import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Badge } from './ui/badge';
import { Alert, AlertDescription } from './ui/alert';
import { 
  Search, 
  FileText, 
  Download, 
  User, 
  LogOut, 
  Calendar,
  Files,
  Brain,
  BookOpen,
  ExternalLink,
  AlertCircle,
  Lightbulb
} from 'lucide-react';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const StudentDashboard = ({ user, token, onLogout }) => {
  const [pdfs, setPdfs] = useState([]);
  const [filteredPdfs, setFilteredPdfs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [pdfSearchQuery, setPdfSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResult, setSearchResult] = useState(null);

  useEffect(() => {
    fetchPdfs();
  }, []);

  useEffect(() => {
    // Filter PDFs based on search query
    if (pdfSearchQuery.trim() === '') {
      setFilteredPdfs(pdfs);
    } else {
      const filtered = pdfs.filter(pdf =>
        pdf.original_filename.toLowerCase().includes(pdfSearchQuery.toLowerCase()) ||
        pdf.uploaded_by_name.toLowerCase().includes(pdfSearchQuery.toLowerCase())
      );
      setFilteredPdfs(filtered);
    }
  }, [pdfSearchQuery, pdfs]);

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

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;

    setSearching(true);
    try {
      const response = await axios.post(`${API}/search`, 
        { query: searchQuery },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setSearchResult(response.data);
    } catch (error) {
      const errorMessage = error.response?.data?.detail || 'Search failed';
      toast.error(errorMessage);
    } finally {
      setSearching(false);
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

  const clearSearch = () => {
    setSearchQuery('');
    setSearchResult(null);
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

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-4">
              <div className="w-10 h-10 bg-gradient-to-br from-green-600 to-emerald-700 rounded-lg flex items-center justify-center">
                <BookOpen className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-display font-bold text-gray-900">EduSearch AI</h1>
                <p className="text-sm text-gray-600">Student Dashboard</p>
              </div>
            </div>
            
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <User className="h-4 w-4 text-gray-600" />
                <span className="text-sm text-gray-700">{user.name}</span>
                <Badge variant="secondary" className="bg-green-100 text-green-800">Student</Badge>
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
        {/* Stats Card */}
        <Card className="glass-effect mb-8">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Available Resources</p>
                <p className="text-2xl font-bold text-gray-900">{pdfs.length} PDFs</p>
              </div>
              <Files className="h-8 w-8 text-green-600" />
            </div>
          </CardContent>
        </Card>

        {/* AI Search Section */}
        <Card className="glass-effect mb-8">
          <CardHeader>
            <div className="flex items-center space-x-2">
              <Brain className="h-5 w-5 text-blue-600" />
              <CardTitle>AI-Powered Question Search</CardTitle>
            </div>
            <CardDescription>
              Ask questions about your study materials and get intelligent answers from PDFs and AI
            </CardDescription>
          </CardHeader>
          
          <CardContent>
            <form onSubmit={handleSearch} className="space-y-4">
              <div className="flex space-x-2">
                <div className="flex-1">
                  <Input
                    placeholder="Ask a question about your study materials..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="form-input"
                    data-testid="ai-search-input"
                  />
                </div>
                <Button
                  type="submit"
                  disabled={!searchQuery.trim() || searching}
                  className="btn-primary text-white px-6"
                  data-testid="search-submit-btn"
                >
                  {searching ? (
                    <div className="flex items-center">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      Searching...
                    </div>
                  ) : (
                    <>
                      <Search className="h-4 w-4 mr-2" />
                      Search
                    </>
                  )}
                </Button>
              </div>
              
              {searchResult && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={clearSearch}
                  className="text-gray-600"
                  data-testid="clear-search-btn"
                >
                  Clear Results
                </Button>
              )}
            </form>

            {/* Search Results */}
            {searchResult && (
              <div className="mt-6 space-y-4 fade-in">
                {/* PDF Answer Section */}
                <div className="answer-section p-4 rounded-lg" data-testid="pdf-answer-section">
                  <div className="flex items-center space-x-2 mb-3">
                    <FileText className="h-5 w-5 text-blue-600" />
                    <h3 className="font-semibold text-gray-900">PDF Answer</h3>
                  </div>
                  
                  {searchResult.pdf_answer ? (
                    <div className="space-y-3">
                      <p className="text-gray-700 leading-relaxed">
                        {searchResult.pdf_answer.context}
                      </p>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2 text-sm text-gray-600">
                          <span>Source:</span>
                          <Badge variant="outline">{searchResult.pdf_answer.pdf_name}</Badge>
                          <span>•</span>
                          <span>Relevance: {searchResult.pdf_answer.relevance_score}</span>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const pdf = pdfs.find(p => p.id === searchResult.pdf_answer.pdf_id);
                            if (pdf) handleDownload(pdf.id, pdf.original_filename);
                          }}
                          className="flex items-center space-x-1"
                          data-testid="view-source-pdf-btn"
                        >
                          <ExternalLink className="h-4 w-4" />
                          <span>View PDF</span>
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Alert data-testid="no-pdf-answer">
                      <AlertCircle className="h-4 w-4" />
                      <AlertDescription>
                        No PDF is available to answer this question
                      </AlertDescription>
                    </Alert>
                  )}
                </div>

                {/* API Answer Section */}
                <div className="api-answer-section p-4 rounded-lg" data-testid="api-answer-section">
                  <div className="flex items-center space-x-2 mb-3">
                    <Lightbulb className="h-5 w-5 text-green-600" />
                    <h3 className="font-semibold text-gray-900">AI Assistant Answer</h3>
                  </div>
                  <div className="text-gray-700 leading-relaxed whitespace-pre-wrap" data-testid="ai-answer-content">
                    {searchResult.api_answer || 'No AI response available'}
                  </div>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* PDF Library Section */}
        <Card className="glass-effect">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>PDF Library</CardTitle>
                <CardDescription>Browse and download available study materials</CardDescription>
              </div>
              <div className="w-72">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="Search PDFs by name..."
                    value={pdfSearchQuery}
                    onChange={(e) => setPdfSearchQuery(e.target.value)}
                    className="pl-10 form-input"
                    data-testid="pdf-search-input"
                  />
                </div>
              </div>
            </div>
          </CardHeader>
          
          <CardContent>
            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {[...Array(8)].map((_, i) => (
                  <Card key={i} className="loading-shimmer h-48" />
                ))}
              </div>
            ) : filteredPdfs.length === 0 ? (
              <div className="text-center py-12">
                <FileText className="mx-auto h-16 w-16 text-gray-400 mb-4" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                  {pdfSearchQuery ? 'No PDFs found' : 'No PDFs available'}
                </h3>
                <p className="text-gray-600">
                  {pdfSearchQuery 
                    ? `No PDFs match "${pdfSearchQuery}"`
                    : 'Check back later for new study materials'
                  }
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {filteredPdfs.map((pdf) => (
                  <Card key={pdf.id} className="pdf-card glass-effect hover:shadow-lg" data-testid={`pdf-card-${pdf.id}`}>
                    <CardHeader className="pb-3">
                      <div className="flex items-start justify-between">
                        <FileText className="h-8 w-8 text-blue-600" />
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
                        onClick={() => handleDownload(pdf.id, pdf.original_filename)}
                        className="w-full btn-secondary text-white"
                        data-testid={`download-btn-${pdf.id}`}
                      >
                        <Download className="h-4 w-4 mr-2" />
                        Download
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default StudentDashboard;