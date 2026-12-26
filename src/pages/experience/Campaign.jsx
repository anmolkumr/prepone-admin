// What a campaign shows, where it leads and the notification that announces it.
import { Alert, Box, Checkbox, FormControlLabel, Typography } from '@mui/material';
import { ActionField, Image, Select, Text2 } from './fields';

export default function Campaign({ body, set, registry, pages, surveys }) {
  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Select label="Shown as" value={body.format} onChange={(format) => set({ format })} options={[['banner', 'Banner on Home'], ['popup', 'Popup on opening'], ['sheet', 'Sheet on opening'], ['fullscreen', 'Full screen on opening']]} sx={{ maxWidth: 320 }} />
      <Text2 label="Title" value={body.title} onChange={(title) => set({ title })} />
      <Text2 label="Message" multiline value={body.body} onChange={(b) => set({ body: b })} />
      <Image label="Image (optional)" value={body.image} onChange={(image) => set({ image })} />
      <Text2 label="Button text" value={body.actionLabel} onChange={(actionLabel) => set({ actionLabel })} />
      <Typography variant="subtitle2">Where the button goes</Typography>
      <ActionField value={body.action} onChange={(action) => set({ action })} registry={registry} pages={pages} surveys={surveys} />
      <FormControlLabel label="Also send a notification" control={<Checkbox checked={!!body.push} onChange={(e) => set({ push: e.target.checked ? { title: body.title, body: body.body } : undefined })} />} />
      {body.push && (
        <>
          <Text2 label="Notification title" value={body.push.title} onChange={(title) => set({ push: { ...body.push, title } })} />
          <Text2 label="Notification text" value={body.push.body} onChange={(text) => set({ push: { ...body.push, body: text } })} />
          <Alert severity="info">Publishing does not send it. After publishing, send it from Results. Quiet hours and daily limits still apply.</Alert>
        </>
      )}
    </Box>
  );
}
