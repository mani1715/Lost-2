import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom';
import axios from 'axios';
import '@/App.css';
import { Toaster, toast } from 'sonner';
import { ItemCard } from '@/components/ItemCard';
import { ItemForm } from '@/components/ItemForm';
import { ItemDetailModal } from '@/components/ItemDetailModal';
import { MatchHistory } from '@/components/MatchHistory';
import { JobMonitor } from '@/components/JobMonitor';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Search, FileText, CheckCircle, Clock, XCircle, Loader2 } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

function HomePage() {
  const [activeTab, setActiveTab] = useState('lost');
  const [lostItems, setLostItems] = useState([]);
  const [foundItems, setFoundItems] = useState([]);
  const [matches, setMatches] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState(null);
  const [showItemForm, setShowItemForm] = useState(false);
  const [formType, setFormType] = useState('lost');
  const [showMatchHistory, setShowMatchHistory] = useState(false);
  const [showJobMonitor, setShowJobMonitor] = useState(false);

  useEffect(() => {
    fetchData();
    // Poll for updates every 10 seconds
    const interval = setInterval(fetchData, 10000);
    return () => clearInterval(interval);
  }, []);

  const fetchData = async () => {
    try {
      const [lostRes, foundRes, matchesRes, jobsRes] = await Promise.all([
        axios.get(`${API}/items/lost`),
        axios.get(`${API}/items/found`),
        axios.get(`${API}/matches`),
        axios.get(`${API}/jobs/status`)
      ]);
      
      setLostItems(lostRes.data.items || []);
      setFoundItems(foundRes.data.items || []);
      setMatches(matchesRes.data.matches || []);
      setJobs(jobsRes.data.jobs || []);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching data:', error);
      setLoading(false);
    }
  };

  const handleItemClick = (item) => {
    setSelectedItem(item);
  };

  const handleAddItem = (type) => {
    setFormType(type);
    setShowItemForm(true);
  };

  const handleItemSubmit = async (formData) => {
    try {
      const endpoint = formType === 'lost' ? `${API}/items/lost` : `${API}/items/found`;
      const response = await axios.post(endpoint, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      
      if (response.data.success) {
        toast.success(
          formType === 'lost' 
            ? '✓ Lost item submitted successfully!' 
            : '✓ Found item submitted! AI matching in progress...'
        );
        setShowItemForm(false);
        fetchData();
      }
    } catch (error) {
      toast.error('Failed to submit item. Please try again.');
      console.error('Error submitting item:', error);
    }
  };

  const handleDeleteItem = async (itemId) => {
    try {
      await axios.delete(`${API}/items/${itemId}`);
      toast.success('Item deleted successfully');
      setSelectedItem(null);
      fetchData();
    } catch (error) {
      toast.error('Failed to delete item');
      console.error('Error deleting item:', error);
    }
  };

  const getStatusBadge = (item) => {
    if (item.lifecycle_status === 'closed') {
      return <Badge variant="secondary" className="ml-2" data-testid="status-badge-closed">Closed</Badge>;
    }
    if (item.lifecycle_status === 'matched') {
      return <Badge variant="success" className="ml-2" data-testid="status-badge-matched">Matched</Badge>;
    }
    return <Badge variant="default" className="ml-2" data-testid="status-badge-active">Active</Badge>;
  };

  const filteredLostItems = lostItems.filter(item => item.lifecycle_status !== 'closed');
  const filteredFoundItems = foundItems.filter(item => item.lifecycle_status !== 'closed');

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 to-indigo-50 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-indigo-50">
      <Toaster position="top-center" richColors />
      
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-indigo-100">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 bg-gradient-to-br from-indigo-500 to-indigo-600 rounded-xl flex items-center justify-center">
                <Search className="h-6 w-6 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-bold bg-gradient-to-r from-indigo-600 to-indigo-800 bg-clip-text text-transparent">
                  Lost & Found
                </h1>
                <p className="text-sm text-slate-600 mt-1">AI-Powered Item Recovery • Phase 4 Enhanced</p>
              </div>
            </div>
            <div className="flex items-center space-x-3">
              <Button
                variant="outline"
                onClick={() => setShowJobMonitor(true)}
                className="hidden sm:flex"
                data-testid="job-monitor-button"
              >
                <Clock className="h-4 w-4 mr-2" />
                Jobs ({jobs.filter(j => j.status === 'pending' || j.status === 'processing').length})
              </Button>
              <Button
                variant="outline"
                onClick={() => setShowMatchHistory(true)}
                className="hidden sm:flex"
                data-testid="match-history-button"
              >
                <CheckCircle className="h-4 w-4 mr-2" />
                Matches ({matches.length})
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <Card data-testid="stat-card-lost">
            <CardHeader className="pb-3">
              <CardDescription>Active Lost Items</CardDescription>
              <CardTitle className="text-3xl">{filteredLostItems.length}</CardTitle>
            </CardHeader>
          </Card>
          <Card data-testid="stat-card-found">
            <CardHeader className="pb-3">
              <CardDescription>Active Found Items</CardDescription>
              <CardTitle className="text-3xl">{filteredFoundItems.length}</CardTitle>
            </CardHeader>
          </Card>
          <Card data-testid="stat-card-matches">
            <CardHeader className="pb-3">
              <CardDescription>Total Matches</CardDescription>
              <CardTitle className="text-3xl text-teal-600">{matches.length}</CardTitle>
            </CardHeader>
          </Card>
          <Card data-testid="stat-card-jobs">
            <CardHeader className="pb-3">
              <CardDescription>Processing Jobs</CardDescription>
              <CardTitle className="text-3xl text-indigo-600">
                {jobs.filter(j => j.status === 'pending' || j.status === 'processing').length}
              </CardTitle>
            </CardHeader>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <div className="flex justify-between items-center mb-6">
            <TabsList className="bg-white" data-testid="tabs-list">
              <TabsTrigger value="lost" className="data-[state=active]:bg-indigo-100" data-testid="tab-lost">
                <FileText className="h-4 w-4 mr-2" />
                Lost Items
              </TabsTrigger>
              <TabsTrigger value="found" className="data-[state=active]:bg-teal-100" data-testid="tab-found">
                <CheckCircle className="h-4 w-4 mr-2" />
                Found Items
              </TabsTrigger>
            </TabsList>
            <Button
              onClick={() => handleAddItem(activeTab)}
              className="bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-700 hover:to-indigo-800"
              data-testid="add-item-button"
            >
              + Report {activeTab === 'lost' ? 'Lost' : 'Found'} Item
            </Button>
          </div>

          <TabsContent value="lost" data-testid="lost-items-content">
            {filteredLostItems.length === 0 ? (
              <Card className="p-12 text-center">
                <FileText className="h-12 w-12 text-slate-300 mx-auto mb-4" />
                <p className="text-slate-500 text-lg">No active lost items</p>
                <p className="text-slate-400 text-sm mt-2">Be the first to report a lost item</p>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredLostItems.map(item => (
                  <ItemCard
                    key={item.id}
                    item={item}
                    onClick={() => handleItemClick(item)}
                    statusBadge={getStatusBadge(item)}
                  />
                ))}
              </div>
            )}
          </TabsContent>

          <TabsContent value="found" data-testid="found-items-content">
            {filteredFoundItems.length === 0 ? (
              <Card className="p-12 text-center">
                <CheckCircle className="h-12 w-12 text-slate-300 mx-auto mb-4" />
                <p className="text-slate-500 text-lg">No active found items</p>
                <p className="text-slate-400 text-sm mt-2">Be the first to report a found item</p>
              </Card>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredFoundItems.map(item => (
                  <ItemCard
                    key={item.id}
                    item={item}
                    onClick={() => handleItemClick(item)}
                    statusBadge={getStatusBadge(item)}
                  />
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </main>

      {/* Modals */}
      {selectedItem && (
        <ItemDetailModal
          item={selectedItem}
          onClose={() => setSelectedItem(null)}
          onDelete={handleDeleteItem}
        />
      )}

      {showItemForm && (
        <ItemForm
          type={formType}
          onClose={() => setShowItemForm(false)}
          onSubmit={handleItemSubmit}
        />
      )}

      {showMatchHistory && (
        <MatchHistory
          matches={matches}
          items={[...lostItems, ...foundItems]}
          onClose={() => setShowMatchHistory(false)}
        />
      )}

      {showJobMonitor && (
        <JobMonitor
          jobs={jobs}
          onClose={() => setShowJobMonitor(false)}
          onRefresh={fetchData}
        />
      )}
    </div>
  );
}

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomePage />} />
        </Routes>
      </BrowserRouter>
    </div>
  );
}

export default App;