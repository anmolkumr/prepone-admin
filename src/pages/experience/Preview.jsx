// The app's own renderer, built for the web (exambro-ui/tool/build_preview.sh), in a phone-sized frame.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Box, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { previewPayload } from '@/lib/experience';
import { tokens } from '@/theme';

const PREVIEW_URL = import.meta.env.VITE_PREVIEW_URL || (import.meta.env.DEV ? 'http://localhost:8765' : '');

export default function Preview({ type, body }) {
  const frame = useRef(null);
  const [language, setLanguage] = useState('en');
  const [mode, setMode] = useState('light');
  const [ready, setReady] = useState(false);
  const origin = PREVIEW_URL ? new URL(PREVIEW_URL).origin : '';

  const post = useCallback(() => {
    const payload = previewPayload(type, body, { language, dark: mode === 'dark' });
    frame.current?.contentWindow?.postMessage(JSON.stringify(payload), origin);
  }, [type, body, language, mode, origin]);

  useEffect(() => {
    const onMessage = (e) => {
      if (e.origin === origin && e.data === 'experience-preview-ready') setReady(true);
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [origin]);

  useEffect(() => { if (ready) post(); }, [ready, post]);

  if (!PREVIEW_URL) return <Typography color="text.secondary">The phone preview is not set up: set VITE_PREVIEW_URL to where the preview build is hosted.</Typography>;

  return (
    <Box>
      <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
        <ToggleButtonGroup size="small" exclusive value={language} onChange={(_, v) => v && setLanguage(v)}>
          <ToggleButton value="en">English</ToggleButton><ToggleButton value="hi">Hindi</ToggleButton>
        </ToggleButtonGroup>
        <ToggleButtonGroup size="small" exclusive value={mode} onChange={(_, v) => v && setMode(v)}>
          <ToggleButton value="light">Light</ToggleButton><ToggleButton value="dark">Dark</ToggleButton>
        </ToggleButtonGroup>
      </Box>
      <Box
        component="iframe" ref={frame} src={PREVIEW_URL} title="Phone preview"
        // A frame that loaded before this component listened would never say it is ready.
        onLoad={() => setTimeout(() => setReady(true), 2500)}
        sx={{ width: 360, height: 700, border: `8px solid #222`, borderRadius: '32px', bgcolor: tokens.rule }}
      />
    </Box>
  );
}
