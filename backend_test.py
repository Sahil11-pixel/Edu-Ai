#!/usr/bin/env python3

import requests
import sys
import json
import os
from datetime import datetime
from pathlib import Path

class EduSearchAPITester:
    def __init__(self, base_url="https://smart-study-hub-11.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.faculty_token = None
        self.student_token = None
        self.faculty_user = None
        self.student_user = None
        self.tests_run = 0
        self.tests_passed = 0
        self.uploaded_pdf_id = None

    def log_test(self, name, success, details=""):
        """Log test results"""
        self.tests_run += 1
        if success:
            self.tests_passed += 1
            print(f"✅ {name} - PASSED")
        else:
            print(f"❌ {name} - FAILED: {details}")
        
        if details:
            print(f"   Details: {details}")

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None, files=None):
        """Run a single API test"""
        url = f"{self.api_url}/{endpoint}"
        default_headers = {'Content-Type': 'application/json'}
        
        if headers:
            default_headers.update(headers)
        
        # Remove Content-Type for file uploads
        if files:
            default_headers.pop('Content-Type', None)

        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        print(f"   Method: {method}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=default_headers)
            elif method == 'POST':
                if files:
                    response = requests.post(url, files=files, headers=default_headers)
                else:
                    response = requests.post(url, json=data, headers=default_headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=default_headers)

            success = response.status_code == expected_status
            response_data = {}
            
            try:
                response_data = response.json()
            except:
                response_data = {"raw_response": response.text}

            self.log_test(name, success, 
                         f"Status: {response.status_code} (expected {expected_status})")
            
            if not success:
                print(f"   Response: {response_data}")

            return success, response_data

        except Exception as e:
            self.log_test(name, False, f"Exception: {str(e)}")
            return False, {}

    def test_faculty_registration(self):
        """Test faculty user registration"""
        timestamp = datetime.now().strftime('%H%M%S')
        faculty_data = {
            "name": f"Test Faculty {timestamp}",
            "email": f"faculty_{timestamp}@test.com",
            "password": "TestPass123!",
            "role": "faculty"
        }
        
        success, response = self.run_test(
            "Faculty Registration",
            "POST",
            "auth/register",
            200,
            data=faculty_data
        )
        
        if success and 'access_token' in response:
            self.faculty_token = response['access_token']
            self.faculty_user = response['user']
            return True
        return False

    def test_student_registration(self):
        """Test student user registration"""
        timestamp = datetime.now().strftime('%H%M%S')
        student_data = {
            "name": f"Test Student {timestamp}",
            "email": f"student_{timestamp}@test.com",
            "password": "TestPass123!",
            "role": "student"
        }
        
        success, response = self.run_test(
            "Student Registration",
            "POST",
            "auth/register",
            200,
            data=student_data
        )
        
        if success and 'access_token' in response:
            self.student_token = response['access_token']
            self.student_user = response['user']
            return True
        return False

    def test_faculty_login(self):
        """Test faculty login"""
        if not self.faculty_user:
            return False
            
        login_data = {
            "email": self.faculty_user['email'],
            "password": "TestPass123!"
        }
        
        success, response = self.run_test(
            "Faculty Login",
            "POST",
            "auth/login",
            200,
            data=login_data
        )
        
        return success and 'access_token' in response

    def test_student_login(self):
        """Test student login"""
        if not self.student_user:
            return False
            
        login_data = {
            "email": self.student_user['email'],
            "password": "TestPass123!"
        }
        
        success, response = self.run_test(
            "Student Login",
            "POST",
            "auth/login",
            200,
            data=login_data
        )
        
        return success and 'access_token' in response

    def test_invalid_login(self):
        """Test login with invalid credentials"""
        login_data = {
            "email": "invalid@test.com",
            "password": "wrongpassword"
        }
        
        success, response = self.run_test(
            "Invalid Login",
            "POST",
            "auth/login",
            401,
            data=login_data
        )
        
        return success

    def create_test_pdf(self):
        """Create a simple test PDF file"""
        try:
            from reportlab.pdfgen import canvas
            from reportlab.lib.pagesizes import letter
            import io
            
            buffer = io.BytesIO()
            p = canvas.Canvas(buffer, pagesize=letter)
            p.drawString(100, 750, "Test PDF Document")
            p.drawString(100, 730, "This is a test PDF for EduSearch AI testing.")
            p.drawString(100, 710, "It contains sample content for search functionality.")
            p.drawString(100, 690, "Keywords: machine learning, artificial intelligence, education")
            p.showPage()
            p.save()
            
            buffer.seek(0)
            return buffer.getvalue()
        except ImportError:
            # Fallback: create a minimal PDF manually
            pdf_content = b"""%PDF-1.4
1 0 obj
<<
/Type /Catalog
/Pages 2 0 R
>>
endobj

2 0 obj
<<
/Type /Pages
/Kids [3 0 R]
/Count 1
>>
endobj

3 0 obj
<<
/Type /Page
/Parent 2 0 R
/MediaBox [0 0 612 792]
/Contents 4 0 R
>>
endobj

4 0 obj
<<
/Length 44
>>
stream
BT
/F1 12 Tf
100 700 Td
(Test PDF Document) Tj
ET
endstream
endobj

xref
0 5
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000206 00000 n 
trailer
<<
/Size 5
/Root 1 0 R
>>
startxref
300
%%EOF"""
            return pdf_content

    def test_pdf_upload_faculty(self):
        """Test PDF upload by faculty"""
        if not self.faculty_token:
            return False
            
        pdf_content = self.create_test_pdf()
        
        files = {
            'file': ('test_document.pdf', pdf_content, 'application/pdf')
        }
        
        headers = {
            'Authorization': f'Bearer {self.faculty_token}'
        }
        
        success, response = self.run_test(
            "Faculty PDF Upload",
            "POST",
            "pdfs/upload",
            200,
            headers=headers,
            files=files
        )
        
        if success and 'id' in response:
            self.uploaded_pdf_id = response['id']
            return True
        return False

    def test_pdf_upload_student_forbidden(self):
        """Test that students cannot upload PDFs"""
        if not self.student_token:
            return False
            
        pdf_content = self.create_test_pdf()
        
        files = {
            'file': ('test_document.pdf', pdf_content, 'application/pdf')
        }
        
        headers = {
            'Authorization': f'Bearer {self.student_token}'
        }
        
        success, response = self.run_test(
            "Student PDF Upload (Should Fail)",
            "POST",
            "pdfs/upload",
            403,
            headers=headers,
            files=files
        )
        
        return success

    def test_get_pdfs(self):
        """Test getting list of PDFs"""
        if not self.faculty_token:
            return False
            
        headers = {
            'Authorization': f'Bearer {self.faculty_token}'
        }
        
        success, response = self.run_test(
            "Get PDFs List",
            "GET",
            "pdfs",
            200,
            headers=headers
        )
        
        return success and isinstance(response, list)

    def test_pdf_download(self):
        """Test PDF download"""
        if not self.uploaded_pdf_id or not self.student_token:
            return False
            
        headers = {
            'Authorization': f'Bearer {self.student_token}'
        }
        
        # Note: This will return binary data, not JSON
        url = f"{self.api_url}/pdfs/{self.uploaded_pdf_id}/download"
        
        try:
            response = requests.get(url, headers=headers)
            success = response.status_code == 200
            self.log_test("PDF Download", success, 
                         f"Status: {response.status_code} (expected 200)")
            return success
        except Exception as e:
            self.log_test("PDF Download", False, f"Exception: {str(e)}")
            return False

    def test_ai_search_student(self):
        """Test AI search functionality for students"""
        if not self.student_token:
            return False
            
        search_data = {
            "query": "What is machine learning?"
        }
        
        headers = {
            'Authorization': f'Bearer {self.student_token}'
        }
        
        success, response = self.run_test(
            "Student AI Search",
            "POST",
            "search",
            200,
            data=search_data,
            headers=headers
        )
        
        return success and 'api_answer' in response

    def test_ai_search_faculty_forbidden(self):
        """Test that faculty cannot use search"""
        if not self.faculty_token:
            return False
            
        search_data = {
            "query": "What is machine learning?"
        }
        
        headers = {
            'Authorization': f'Bearer {self.faculty_token}'
        }
        
        success, response = self.run_test(
            "Faculty AI Search (Should Fail)",
            "POST",
            "search",
            403,
            data=search_data,
            headers=headers
        )
        
        return success

    def test_pdf_delete_faculty(self):
        """Test PDF deletion by faculty"""
        if not self.uploaded_pdf_id or not self.faculty_token:
            return False
            
        headers = {
            'Authorization': f'Bearer {self.faculty_token}'
        }
        
        success, response = self.run_test(
            "Faculty PDF Delete",
            "DELETE",
            f"pdfs/{self.uploaded_pdf_id}",
            200,
            headers=headers
        )
        
        return success

def main():
    print("🚀 Starting EduSearch AI Backend API Testing")
    print("=" * 60)
    
    tester = EduSearchAPITester()
    
    # Test sequence
    tests = [
        # Authentication tests
        ("Faculty Registration", tester.test_faculty_registration),
        ("Student Registration", tester.test_student_registration),
        ("Faculty Login", tester.test_faculty_login),
        ("Student Login", tester.test_student_login),
        ("Invalid Login", tester.test_invalid_login),
        
        # PDF management tests
        ("Faculty PDF Upload", tester.test_pdf_upload_faculty),
        ("Student PDF Upload (Forbidden)", tester.test_pdf_upload_student_forbidden),
        ("Get PDFs List", tester.test_get_pdfs),
        ("PDF Download", tester.test_pdf_download),
        
        # Search tests
        ("Student AI Search", tester.test_ai_search_student),
        ("Faculty AI Search (Forbidden)", tester.test_ai_search_faculty_forbidden),
        
        # Cleanup
        ("Faculty PDF Delete", tester.test_pdf_delete_faculty),
    ]
    
    # Run all tests
    for test_name, test_func in tests:
        print(f"\n{'='*20} {test_name} {'='*20}")
        try:
            test_func()
        except Exception as e:
            tester.log_test(test_name, False, f"Unexpected error: {str(e)}")
    
    # Print final results
    print(f"\n{'='*60}")
    print(f"📊 FINAL RESULTS")
    print(f"{'='*60}")
    print(f"Tests Run: {tester.tests_run}")
    print(f"Tests Passed: {tester.tests_passed}")
    print(f"Tests Failed: {tester.tests_run - tester.tests_passed}")
    print(f"Success Rate: {(tester.tests_passed/tester.tests_run)*100:.1f}%")
    
    # Return appropriate exit code
    return 0 if tester.tests_passed == tester.tests_run else 1

if __name__ == "__main__":
    sys.exit(main())