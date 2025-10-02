import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Badge } from './ui/badge';
import { Alert, AlertDescription } from './ui/alert';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog';
import { 
  Upload, 
  FileText, 
  Trash2, 
  Download, 
  Search, 
  User, 
  LogOut, 
  Calendar,
  Files,
  AlertCircle,
  CheckCircle
} from 'lucide-react';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const FacultyDashboard = ({ user, token, onLogout }) => {
  const [pdfs, setPdfs] = useState([]);
  const [filteredPdfs, setFilteredPdfs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);

  useEffect(() => {
    fetchPdfs();
  }, []);

  useEffect(() => {
    // Filter PDFs based on search query
    if (searchQuery.trim() === '') {
      setFilteredPdfs(pdfs);
    } else {
      const filtered = pdfs.filter(pdf =>
        pdf.original_filename.toLowerCase().includes(searchQuery.toLowerCase()) ||
        pdf.uploaded_by_name.toLowerCase().includes(searchQuery.toLowerCase())
      );
      setFilteredPdfs(filtered);
    }
  }, [searchQuery, pdfs]);

  const fetchPdfs = async () => {
    try {
      const response = await axios.get(`${API}/pdfs`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setPdfs(response.data);
    } catch (error) {
      toast.error('Failed to load PDFs');
      console.error('Error fetching PDFs:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelect = (event) => {
    const file = event.target.files[0];
    if (file) {
      if (file.type !== 'application/pdf') {
        toast.error('Please select a PDF file');
        return;
      }
      if (file.size > 50 * 1024 * 1024) {
        toast.error('File size must be less than 50MB');
        return;
      }
      setSelectedFile(file);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    setUploading(true);
    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
      const response = await axios.post(`${API}/pdfs/upload`, formData, {
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'multipart/form-data'
        }
      });

      toast.success('PDF uploaded successfully!');
      setSelectedFile(null);
      setUploadDialogOpen(false);
      fetchPdfs();
    } catch (error) {
      const errorMessage = error.response?.data?.detail || 'Upload failed';
      toast.error(errorMessage);
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (pdfId) => {
    if (!window.confirm('Are you sure you want to delete this PDF?')) return;

    try {
      await axios.delete(`${API}/pdfs/${pdfId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      toast.success('PDF deleted successfully');
      fetchPdfs();
    } catch (error) {
      const errorMessage = error.response?.data?.detail || 'Delete failed';
      toast.error(errorMessage);
    }
  };

  const handleDownload = async (pdfId, filename) => {
    try {
      const response = await axios.get(`${API}/pdfs/${pdfId}/download`, {
        headers: { Authorization: `Bearer ${token}` },
        responseType: 'blob'
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (error) {
      toast.error('Download failed');
    }
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Get user's PDFs and others separately
  const userPdfs = filteredPdfs.filter(pdf => pdf.uploaded_by === user.id);
  const otherPdfs = filteredPdfs.filter(pdf => pdf.uploaded_by !== user.id);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-4">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-lg flex items-center justify-center">
                <FileText className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-display font-bold text-gray-900">EduSearch AI</h1>
                <p className="text-sm text-gray-600">Faculty Dashboard</p>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <User className="h-4 w-4 text-gray-600" />
                <span className="text-sm text-gray-700">{user.name}</span>
                <Badge variant="secondary" className="bg-blue-100 text-blue-800">Faculty</Badge>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={onLogout}
                className="flex items-center space-x-2"
                data-testid="logout-btn"
              >
                <LogOut className="h-4 w-4" />
                <span>Logout</span>
              </Button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card className="glass-effect">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Total PDFs</p>
                  <p className="text-2xl font-bold text-gray-900">{pdfs.length}</p>
                </div>
                <Files className="h-8 w-8 text-blue-600" />
              </div>
            </CardContent>
          </Card>
          
          <Card className="glass-effect">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">My Uploads</p>
                  <p className="text-2xl font-bold text-gray-900">{userPdfs.length}</p>
                </div>
                <Upload className="h-8 w-8 text-green-600" />
              </div>
            </CardContent>
          </Card>
          
          <Card className="glass-effect">
            <CardContent className="p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-600">Other Faculty</p>
                  <p className="text-2xl font-bold text-gray-900">{otherPdfs.length}</p>
                </div>
                <User className="h-8 w-8 text-purple-600" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Actions Bar */}
        <div className="flex flex-col sm:flex-row gap-4 items-center justify-between mb-6">
          <div className="flex-1 max-w-md">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Search PDFs by name or author..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 form-input"
                data-testid="pdf-search-input"
              />
            </div>
          </div>
          
          <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
            <DialogTrigger asChild>
              <Button className="btn-primary text-white" data-testid="upload-pdf-btn">
                <Upload className="h-4 w-4 mr-2" />
                Upload PDF
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Upload PDF Document</DialogTitle>
                <DialogDescription>
                  Select a PDF file to upload (max 50MB)
                </DialogDescription>
              </DialogHeader>
              
              <div className="space-y-4">
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center file-upload-area">
                  <input
                    type="file"
                    accept=".pdf"
                    onChange={handleFileSelect}
                    className="hidden"
                    id="file-upload"
                    data-testid="file-upload-input"
                  />
                  <label htmlFor="file-upload" className="cursor-pointer block w-full">
                    <Upload className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                    <p className="text-sm text-gray-600">
                      Click to select PDF file or drag and drop
                    </p>
                  </label>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => document.getElementById('file-upload').click()}
                    className="mt-4"
                    data-testid="file-select-btn"
                  >
                    Select File
                  </Button>
                </div>
                
                {selectedFile && (
                  <Alert>
                    <CheckCircle className="h-4 w-4" />
                    <AlertDescription>
                      Selected: {selectedFile.name} ({formatFileSize(selectedFile.size)})
                    </AlertDescription>
                  </Alert>
                )}
                
                <div className="flex justify-end space-x-2">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSelectedFile(null);
                      setUploadDialogOpen(false);
                    }}
                    disabled={uploading}
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={handleUpload}
                    disabled={!selectedFile || uploading}
                    className="btn-primary text-white"
                    data-testid="confirm-upload-btn"
                  >
                    {uploading ? (
                      <div className="flex items-center">
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                        Uploading...
                      </div>
                    ) : (
                      'Upload'
                    )}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* PDF Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {[...Array(8)].map((_, i) => (
              <Card key={i} className="loading-shimmer h-48" />
            ))}
          </div>
        ) : filteredPdfs.length === 0 ? (
          <Card className="glass-effect text-center py-12">
            <CardContent>
              <FileText className="mx-auto h-16 w-16 text-gray-400 mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                {searchQuery ? 'No PDFs found' : 'No PDFs uploaded yet'}
              </h3>
              <p className="text-gray-600">
                {searchQuery 
                  ? `No PDFs match "${searchQuery}"`
                  : 'Upload your first PDF to get started'
                }
              </p>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* User's PDFs */}
            {userPdfs.length > 0 && (
              <>
                <h2 className="text-lg font-semibold text-gray-900 mb-4">My Uploads</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 mb-8">
                  {userPdfs.map((pdf) => (
                    <Card key={pdf.id} className="pdf-card glass-effect hover:shadow-lg" data-testid={`pdf-card-${pdf.id}`}>
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between">
                          <FileText className="h-8 w-8 text-blue-600" />
                          <Badge className="bg-green-100 text-green-800">Own</Badge>
                        </div>
                        <CardTitle className="text-sm font-medium truncate" title={pdf.original_filename}>
                          {pdf.original_filename}
                        </CardTitle>
                        <CardDescription>
                          <div className="space-y-1 text-xs">
                            <p>{formatFileSize(pdf.file_size)}</p>
                            <p className="flex items-center">
                              <Calendar className="h-3 w-3 mr-1" />
                              {formatDate(pdf.created_at)}
                            </p>
                          </div>
                        </CardDescription>
                      </CardHeader>
                      
                      <CardContent className="pt-0">
                        <div className="flex space-x-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDownload(pdf.id, pdf.original_filename)}
                            className="flex-1"
                            data-testid={`download-btn-${pdf.id}`}
                          >
                            <Download className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleDelete(pdf.id)}
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                            data-testid={`delete-btn-${pdf.id}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </>
            )}

            {/* Other PDFs */}
            {otherPdfs.length > 0 && (
              <>
                <h2 className="text-lg font-semibold text-gray-900 mb-4">Other Faculty PDFs</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                  {otherPdfs.map((pdf) => (
                    <Card key={pdf.id} className="pdf-card glass-effect hover:shadow-lg" data-testid={`pdf-card-${pdf.id}`}>
                      <CardHeader className="pb-3">
                        <div className="flex items-start justify-between">
                          <FileText className="h-8 w-8 text-gray-600" />
                          <Badge variant="secondary">{pdf.uploaded_by_name}</Badge>
                        </div>
                        <CardTitle className="text-sm font-medium truncate" title={pdf.original_filename}>
                          {pdf.original_filename}
                        </CardTitle>
                        <CardDescription>
                          <div className="space-y-1 text-xs">
                            <p>{formatFileSize(pdf.file_size)}</p>
                            <p className="flex items-center">
                              <Calendar className="h-3 w-3 mr-1" />
                              {formatDate(pdf.created_at)}
                            </p>
                          </div>
                        </CardDescription>
                      </CardHeader>
                      
                      <CardContent className="pt-0">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleDownload(pdf.id, pdf.original_filename)}
                          className="w-full"
                          data-testid={`download-btn-${pdf.id}`}
                        >
                          <Download className="h-4 w-4 mr-2" />
                          Download
                        </Button>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default FacultyDashboard;