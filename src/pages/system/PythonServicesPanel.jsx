import { useCallback, useEffect, useState } from 'react';
import { Box, Button, Chip, Skeleton, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import { RefreshCw } from 'lucide-react';
import { Panel, PanelHeader } from '@/components/Panel';
import { PyServiceError, pyGet } from '@/lib/pyApi';
import { tokens } from '@/theme';

const CHECK_LABEL = { mongodb: 'MongoDB', chromadb: 'ChromaDB', gemini: 'Gemini', embeddings: 'Embeddings' };
const POLL_MS = 15000;

function useOverview() {
  const [state, setState] = useState({ status: 'loading', data: null, error: '' });
  const load = useCallback(async (signal) => {
    try {
      setState({ status: 'ready', data: await pyGet('/admin/overview', signal), error: '' });
    } catch (err) {
      if (err?.name === 'AbortError') return;
      setState({ status: 'error', data: null, error: err instanceof PyServiceError ? err.message : 'Could not reach the Python service.' });
    }
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    const timer = setInterval(() => load(controller.signal), POLL_MS);
    return () => { controller.abort(); clearInterval(timer); };
  }, [load]);
  return [state, () => load()];
}

const Dot = ({ ok }) => <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: ok ? tokens.green : tokens.red, flexShrink: 0 }} />;

// Dependency checks and job counts from the local Python service (GET /admin/overview).
export default function PythonServicesPanel() {
  const [{ status, data, error }, refresh] = useOverview();
  const busyServices = (data?.services || []).filter((s) => s.total > 0);

  return (
    <Panel sx={{ mb: 3 }}>
      <PanelHeader
        title="Python service"
        description="AI generation, document processing and the vector index. Runs on this computer."
        action={<Button size="small" startIcon={<RefreshCw size={14} />} onClick={refresh} disabled={status === 'loading'}>Refresh</Button>}
      />

      {status === 'loading' && <Box sx={{ p: 3 }}><Skeleton height={28} /><Skeleton height={28} /></Box>}

      {status === 'error' && (
        <Box sx={{ p: 3, display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Dot ok={false} />
          <Box>
            <Typography sx={{ fontWeight: 600 }}>Not reachable</Typography>
            <Typography variant="body2" color="text.secondary">{error}</Typography>
          </Box>
        </Box>
      )}

      {status === 'ready' && data && (
        <>
          <Box sx={{ p: 3, display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr 1fr', md: 'repeat(4, 1fr)' } }}>
            {Object.entries(data.checks).map(([key, check]) => (
              <Box key={key} sx={{ display: 'flex', gap: 1.25, alignItems: 'flex-start', minWidth: 0 }}>
                <Box sx={{ pt: '7px' }}><Dot ok={check.ok} /></Box>
                <Box sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 600, fontSize: 15 }}>{CHECK_LABEL[key] || key}</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', wordBreak: 'break-word' }}>{check.detail}</Typography>
                </Box>
              </Box>
            ))}
          </Box>

          <Box sx={{ borderTop: `1px solid ${tokens.rule}`, px: 3, py: 2 }}>
            <Typography variant="subtitle2" sx={{ mb: 1 }}>Jobs since the service started</Typography>
            {busyServices.length === 0 ? (
              <Typography variant="body2" color="text.secondary">No jobs have run yet.</Typography>
            ) : (
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Job type</TableCell>
                    <TableCell align="right">Running</TableCell>
                    <TableCell align="right">Done</TableCell>
                    <TableCell align="right">Failed</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {busyServices.map((s) => (
                    <TableRow key={s.service}>
                      <TableCell>{s.service}</TableCell>
                      <TableCell align="right">{s.queued + s.processing}</TableCell>
                      <TableCell align="right">{s.done}</TableCell>
                      <TableCell align="right" sx={{ color: s.failed ? tokens.red : undefined, fontWeight: s.failed ? 600 : 400 }}>{s.failed}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            {data.active_jobs.length > 0 && (
              <Box sx={{ mt: 1.5, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                {data.active_jobs.map((j) => (
                  <Chip key={j.job_id} size="small" label={`${j.service}${j.progress ? ` · ${j.progress}` : ''}`} />
                ))}
              </Box>
            )}
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
              Job history lives in the service's memory and resets when it restarts.
            </Typography>
          </Box>
        </>
      )}
    </Panel>
  );
}
