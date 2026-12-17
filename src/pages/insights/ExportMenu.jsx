import { useState } from 'react';
import { Button, ListItemText, Menu, MenuItem, Tooltip } from '@mui/material';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import { downloadCsv } from '@/lib/csv';

// Download what the current tab shows as CSV files. `datasets` is null until everything on the tab has loaded for
// the range on screen, so a file never mixes in numbers from a previous range.
export default function ExportMenu({ datasets }) {
  const [anchor, setAnchor] = useState(null);

  const save = (set) => {
    setAnchor(null);
    try {
      downloadCsv(set.filename, set.rows);
      toast.success(`Saved ${set.filename}`);
    } catch {
      toast.error("Couldn't create the file. Try again.");
    }
  };

  return (
    <>
      <Tooltip title={datasets ? '' : 'Available once everything on this tab has loaded'}>
        <span>
          <Button
            variant="outlined" size="small" startIcon={<Download size={14} />} disabled={!datasets}
            aria-haspopup="menu" aria-expanded={Boolean(anchor)} onClick={(e) => (datasets.length === 1 ? save(datasets[0]) : setAnchor(e.currentTarget))}
          >
            Export
          </Button>
        </span>
      </Tooltip>
      <Menu anchorEl={anchor} open={Boolean(anchor) && Boolean(datasets)} onClose={() => setAnchor(null)} slotProps={{ list: { 'aria-label': 'Choose a CSV file to save' } }}>
        {(datasets || []).map((set) => (
          <MenuItem key={set.id} onClick={() => save(set)}>
            <ListItemText primary={set.label} secondary={`CSV, ${set.rows.length - 1} ${set.rows.length === 2 ? 'row' : 'rows'}`} />
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}
