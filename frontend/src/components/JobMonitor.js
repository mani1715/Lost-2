import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Clock, CheckCircle, XCircle, Loader2, RefreshCw, AlertCircle } from 'lucide-react';

export function JobMonitor({ jobs, onClose, onRefresh }) {
  const getStatusIcon = (status) => {
    switch (status) {
      case 'pending':
        return <Clock className="h-4 w-4 text-slate-500" />;
      case 'processing':
        return <Loader2 className="h-4 w-4 text-indigo-500 animate-spin" />;
      case 'completed':
        return <CheckCircle className="h-4 w-4 text-teal-500" />;
      case 'failed':
        return <XCircle className="h-4 w-4 text-red-500" />;
      default:
        return <AlertCircle className="h-4 w-4 text-slate-400" />;
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case 'pending':
        return <Badge variant="secondary" data-testid={`job-status-pending`}>Pending</Badge>;
      case 'processing':
        return <Badge className="bg-indigo-500" data-testid={`job-status-processing`}>Processing</Badge>;
      case 'completed':
        return <Badge className="bg-teal-500" data-testid={`job-status-completed`}>Completed</Badge>;
      case 'failed':
        return <Badge variant="destructive" data-testid={`job-status-failed`}>Failed</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const pendingJobs = jobs.filter(j => j.status === 'pending');
  const processingJobs = jobs.filter(j => j.status === 'processing');
  const completedJobs = jobs.filter(j => j.status === 'completed');
  const failedJobs = jobs.filter(j => j.status === 'failed');

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto" data-testid="job-monitor-modal">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <div>
              <DialogTitle className="text-2xl flex items-center gap-2">
                <Clock className="h-6 w-6 text-indigo-600" />
                Job Monitor
              </DialogTitle>
              <DialogDescription>
                Track AI matching jobs and their status
              </DialogDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={onRefresh}
              data-testid="refresh-jobs-button"
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              Refresh
            </Button>
          </div>
        </DialogHeader>

        {/* Stats */}
        <div className="grid grid-cols-4 gap-3 mt-4">
          <Card>
            <CardContent className="pt-4 pb-3">
              <div className="text-center">
                <p className="text-2xl font-bold text-slate-600">{pendingJobs.length}</p>
                <p className="text-xs text-slate-500">Pending</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-3">
              <div className="text-center">
                <p className="text-2xl font-bold text-indigo-600">{processingJobs.length}</p>
                <p className="text-xs text-slate-500">Processing</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-3">
              <div className="text-center">
                <p className="text-2xl font-bold text-teal-600">{completedJobs.length}</p>
                <p className="text-xs text-slate-500">Completed</p>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4 pb-3">
              <div className="text-center">
                <p className="text-2xl font-bold text-red-600">{failedJobs.length}</p>
                <p className="text-xs text-slate-500">Failed</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Jobs List */}
        <div className="space-y-3 mt-6">
          {jobs.length === 0 ? (
            <Card className="p-12 text-center">
              <Clock className="h-12 w-12 text-slate-300 mx-auto mb-4" />
              <p className="text-slate-500 text-lg">No jobs yet</p>
              <p className="text-slate-400 text-sm mt-2">
                Jobs will appear here when found items are submitted for matching
              </p>
            </Card>
          ) : (
            jobs.map(job => (
              <Card key={job.id} className="border-l-4 border-l-indigo-500" data-testid={`job-card-${job.id}`}>
                <CardContent className="pt-4">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3 flex-1">
                      {getStatusIcon(job.status)}
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="font-medium text-sm" data-testid="job-id">Job #{job.id.slice(0, 8)}</span>
                          {getStatusBadge(job.status)}
                        </div>
                        <p className="text-sm text-slate-600" data-testid="job-item-id">
                          Found Item: {job.found_item_id.slice(0, 8)}
                        </p>
                        {job.error_message && (
                          <div className="mt-2 p-2 bg-red-50 rounded text-xs text-red-700" data-testid="job-error">
                            Error: {job.error_message}
                          </div>
                        )}
                        {job.retry_count > 0 && (
                          <p className="text-xs text-slate-500 mt-1" data-testid="job-retry">
                            Retry attempt: {job.retry_count}/{job.max_retries}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="text-right text-xs text-slate-500">
                      <p>Created: {new Date(job.created_at).toLocaleTimeString()}</p>
                      <p>Updated: {new Date(job.updated_at).toLocaleTimeString()}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}