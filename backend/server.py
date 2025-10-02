from fastapi import FastAPI, APIRouter, File, UploadFile, HTTPException, Depends, Form, Query
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.responses import FileResponse, StreamingResponse
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional, Dict, Any
from datetime import datetime, timedelta
from dotenv import load_dotenv
from pathlib import Path
import os
import logging
import uuid
import bcrypt
import jwt
import io
from PyPDF2 import PdfReader
from emergentintegrations.llm.chat import LlmChat, UserMessage
import asyncio

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT settings
JWT_SECRET = os.environ['JWT_SECRET_KEY']
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24

# Google API key for Gemini
GOOGLE_API_KEY = os.environ['GOOGLE_API_KEY']

# Create upload directory
UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)

app = FastAPI()
api_router = APIRouter(prefix="/api")
security = HTTPBearer()

# Pydantic Models
class User(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    name: str
    role: str  # "faculty" or "student"
    password_hash: str
    created_at: datetime = Field(default_factory=datetime.utcnow)

class UserCreate(BaseModel):
    email: EmailStr
    name: str
    role: str
    password: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: str
    email: str
    name: str
    role: str
    created_at: datetime

class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse

class PDFDocument(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    filename: str
    original_filename: str
    file_path: str
    file_size: int
    uploaded_by: str  # user_id
    uploaded_by_name: str
    content_text: str
    created_at: datetime = Field(default_factory=datetime.utcnow)

class PDFResponse(BaseModel):
    id: str
    filename: str
    original_filename: str
    file_size: int
    uploaded_by: str
    uploaded_by_name: str
    created_at: datetime

class SearchQuery(BaseModel):
    query: str

class SearchResult(BaseModel):
    pdf_answer: Optional[Dict[str, Any]]
    api_answer: str

# Authentication functions
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(hours=JWT_EXPIRATION_HOURS)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, JWT_SECRET, algorithm=JWT_ALGORITHM)
    return encoded_jwt

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid authentication credentials")
        
        user = await db.users.find_one({"id": user_id})
        if user is None:
            raise HTTPException(status_code=401, detail="User not found")
        
        return User(**user)
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid authentication credentials")

# PDF text extraction
def extract_text_from_pdf(file_content: bytes) -> str:
    try:
        pdf_reader = PdfReader(io.BytesIO(file_content))
        text = ""
        for page in pdf_reader.pages:
            text += page.extract_text()
        return text
    except Exception as e:
        logging.error(f"Error extracting text from PDF: {e}")
        return ""

# AI search function
async def search_with_gemini(query: str) -> str:
    try:
        chat = LlmChat(
            api_key=GOOGLE_API_KEY,
            session_id=str(uuid.uuid4()),
            system_message="You are an intelligent educational assistant. Answer questions clearly and concisely."
        ).with_model("gemini", "gemini-2.5-pro")
        
        user_message = UserMessage(text=query)
        response = await chat.send_message(user_message)
        return response
    except Exception as e:
        logging.error(f"Error with Gemini API: {e}")
        return "Sorry, I couldn't generate an AI response at this moment."

# Search in PDF content
async def search_in_pdfs(query: str) -> Optional[Dict[str, Any]]:
    query_lower = query.lower()
    pdfs = await db.pdfs.find().to_list(length=None)
    
    best_match = None
    best_score = 0
    
    for pdf in pdfs:
        content = pdf.get("content_text", "").lower()
        if query_lower in content:
            # Simple scoring based on query word occurrences
            score = content.count(query_lower)
            if score > best_score:
                best_score = score
                # Extract context around the match
                index = content.find(query_lower)
                start = max(0, index - 100)
                end = min(len(content), index + 200)
                context = pdf.get("content_text", "")[start:end]
                
                best_match = {
                    "pdf_name": pdf["original_filename"],
                    "pdf_id": pdf["id"],
                    "context": context,
                    "relevance_score": score
                }
    
    return best_match

# Auth endpoints
@api_router.post("/auth/register", response_model=Token)
async def register(user_data: UserCreate):
    # Check if user exists
    existing_user = await db.users.find_one({"email": user_data.email})
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Validate role
    if user_data.role not in ["faculty", "student"]:
        raise HTTPException(status_code=400, detail="Role must be 'faculty' or 'student'")
    
    # Create user
    hashed_password = hash_password(user_data.password)
    user = User(
        email=user_data.email,
        name=user_data.name,
        role=user_data.role,
        password_hash=hashed_password
    )
    
    await db.users.insert_one(user.dict())
    
    # Create token
    access_token = create_access_token(data={"sub": user.id})
    user_response = UserResponse(**user.dict())
    
    return Token(
        access_token=access_token,
        token_type="bearer",
        user=user_response
    )

@api_router.post("/auth/login", response_model=Token)
async def login(user_data: UserLogin):
    user = await db.users.find_one({"email": user_data.email})
    
    if not user or not verify_password(user_data.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    
    access_token = create_access_token(data={"sub": user["id"]})
    user_response = UserResponse(**user)
    
    return Token(
        access_token=access_token,
        token_type="bearer",
        user=user_response
    )

# PDF management endpoints
@api_router.post("/pdfs/upload", response_model=PDFResponse)
async def upload_pdf(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user)
):
    # Check if user is faculty
    if current_user.role != "faculty":
        raise HTTPException(status_code=403, detail="Only faculty can upload PDFs")
    
    # Check file type
    if not file.filename.endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Only PDF files are allowed")
    
    # Check file size (50MB limit)
    content = await file.read()
    if len(content) > 50 * 1024 * 1024:  # 50MB
        raise HTTPException(status_code=400, detail="File size exceeds 50MB limit")
    
    # Generate unique filename
    file_id = str(uuid.uuid4())
    filename = f"{file_id}.pdf"
    file_path = UPLOAD_DIR / filename
    
    # Save file
    with open(file_path, "wb") as buffer:
        buffer.write(content)
    
    # Extract text content
    content_text = extract_text_from_pdf(content)
    
    # Create PDF document
    pdf_doc = PDFDocument(
        filename=filename,
        original_filename=file.filename,
        file_path=str(file_path),
        file_size=len(content),
        uploaded_by=current_user.id,
        uploaded_by_name=current_user.name,
        content_text=content_text
    )
    
    await db.pdfs.insert_one(pdf_doc.dict())
    
    return PDFResponse(**pdf_doc.dict())

@api_router.get("/pdfs", response_model=List[PDFResponse])
async def get_pdfs(current_user: User = Depends(get_current_user)):
    pdfs = await db.pdfs.find().to_list(length=None)
    return [PDFResponse(**pdf) for pdf in pdfs]

@api_router.delete("/pdfs/{pdf_id}")
async def delete_pdf(pdf_id: str, current_user: User = Depends(get_current_user)):
    pdf = await db.pdfs.find_one({"id": pdf_id})
    if not pdf:
        raise HTTPException(status_code=404, detail="PDF not found")
    
    # Check if user is faculty and owns the PDF
    if current_user.role != "faculty" or pdf["uploaded_by"] != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to delete this PDF")
    
    # Delete file
    file_path = Path(pdf["file_path"])
    if file_path.exists():
        file_path.unlink()
    
    # Delete from database
    await db.pdfs.delete_one({"id": pdf_id})
    
    return {"message": "PDF deleted successfully"}

@api_router.get("/pdfs/{pdf_id}/download")
async def download_pdf(pdf_id: str, current_user: User = Depends(get_current_user)):
    pdf = await db.pdfs.find_one({"id": pdf_id})
    if not pdf:
        raise HTTPException(status_code=404, detail="PDF not found")
    
    file_path = Path(pdf["file_path"])
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File not found")
    
    return FileResponse(
        path=file_path,
        filename=pdf["original_filename"],
        media_type="application/pdf"
    )

# Search endpoints
@api_router.post("/search", response_model=SearchResult)
async def search(query: SearchQuery, current_user: User = Depends(get_current_user)):
    # Check if user is student
    if current_user.role != "student":
        raise HTTPException(status_code=403, detail="Only students can use search")
    
    # Search in PDFs
    pdf_result = await search_in_pdfs(query.query)
    
    # Get AI answer
    ai_answer = await search_with_gemini(query.query)
    
    return SearchResult(
        pdf_answer=pdf_result,
        api_answer=ai_answer
    )

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()