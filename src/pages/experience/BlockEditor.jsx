// The layer list and property form for Home layouts and custom pages.
import { useState } from 'react';
import { Box, Button, IconButton, Typography } from '@mui/material';
import { ArrowDown, ArrowUp, GripVertical, Trash2 } from 'lucide-react';
import {
  addNode, CONTAINERS, depthOf, findNode, ICONS, LABELS, moveNode, nextId, nodeLabel, PROPS, removeNode, shiftNode, title, updateNode,
} from '@/lib/experience';
import { tokens } from '@/theme';
import { ActionField, Color, Image, Num, Select, Text2, When } from './fields';

function Layers({ nodes, depth, selected, onSelect, onChange, root }) {
  return (nodes || []).map((n) => (
    <Box key={n.id}>
      <Box
        draggable
        onDragStart={(e) => { e.stopPropagation(); e.dataTransfer.setData('text/plain', n.id); }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); e.stopPropagation(); onChange(moveNode(root, e.dataTransfer.getData('text/plain'), n.id)); }}
        sx={{ display: 'flex', alignItems: 'center', gap: 0.5, pl: depth * 2.5, pr: 0.5, borderRadius: 1, bgcolor: selected === n.id ? tokens.inkTint : 'transparent' }}
      >
        <GripVertical size={14} color={tokens.muted} />
        <Button onClick={() => onSelect(n.id)} sx={{ flex: 1, justifyContent: 'flex-start', textTransform: 'none', color: 'text.primary' }}>{nodeLabel(n)}</Button>
        <IconButton size="small" aria-label={`Move ${nodeLabel(n)} up`} onClick={() => onChange(shiftNode(root, n.id, -1))}><ArrowUp size={14} /></IconButton>
        <IconButton size="small" aria-label={`Move ${nodeLabel(n)} down`} onClick={() => onChange(shiftNode(root, n.id, 1))}><ArrowDown size={14} /></IconButton>
        <IconButton size="small" aria-label={`Remove ${nodeLabel(n)}`} onClick={() => onChange(removeNode(root, n.id))}><Trash2 size={14} /></IconButton>
      </Box>
      {n.children && <Layers nodes={n.children} depth={depth + 1} selected={selected} onSelect={onSelect} onChange={onChange} root={root} />}
    </Box>
  ));
}

function Property({ name, value, onChange, registry, pages, surveys }) {
  if (name === 'title' || name === 'subtitle' || name === 'label') return <Text2 label={title(name)} value={value} onChange={onChange} />;
  if (name === 'body') return <Text2 label="Text (# heading, - bullet, **bold**)" multiline value={value} onChange={onChange} />;
  if (name === 'image') return <Image label="Image" value={value} onChange={onChange} />;
  if (name === 'background' || name === 'foreground') return <Color label={name === 'background' ? 'Background' : 'Text and icon colour'} value={value} onChange={onChange} />;
  if (name === 'action') return <ActionField value={value} onChange={onChange} registry={registry} pages={pages} surveys={surveys} />;
  if (name === 'icon') return <Select label="Icon" value={value} onChange={onChange} options={[['', 'None'], ...ICONS.map((i) => [i, title(i)])]} />;
  if (name === 'style') return <Select label="Style" value={value} onChange={onChange} options={['title', 'heading', 'body', 'caption', 'primary', 'secondary']} />;
  if (name === 'columns') return <Num label="Columns" min={1} max={4} value={value} onChange={onChange} />;
  if (name === 'height') return <Num label="Height" min={0} max={600} value={value} onChange={onChange} />;
  if (name === 'aspectRatio') return <Num label="Width ÷ height" min={0.25} max={6} value={value} onChange={onChange} />;
  if (name === 'until') return <When label="Counts down to" value={value} onChange={onChange} />;
  return null;
}

export default function BlockEditor({ nodes, onChange, registry, pages, surveys, native }) {
  const [selected, setSelected] = useState(null);
  const node = selected ? findNode(nodes, selected) : null;
  const isContainer = node && CONTAINERS.includes(node.type);
  const canNest = isContainer && depthOf(nodes, selected) < 3;
  const parent = canNest ? selected : null;

  const add = (type) => {
    if (!type) return;
    const isNative = type.startsWith('native.');
    const id = nextId(nodes, type);
    const item = { id, type, ...(!isNative && CONTAINERS.includes(type) ? { children: [] } : {}) };
    onChange(addNode(nodes, isNative ? null : parent, item));
    setSelected(id);
  };

  const used = new Set(nodes.map((n) => n.type));
  const options = [
    ...(native ? registry.nativeSections.filter((s) => !used.has(`native.${s}`)).map((s) => [`native.${s}`, `App: ${LABELS.native[s] || s}`]) : []),
    ...registry.components.map((c) => [c, title(c)]),
  ];

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Box>
        <Layers nodes={nodes} depth={0} selected={selected} onSelect={setSelected} onChange={onChange} root={nodes} />
        {!nodes.length && <Typography color="text.secondary">Nothing here yet.</Typography>}
      </Box>
      <Select label={parent ? `Add inside ${nodeLabel(node)}` : 'Add a component'} value="" onChange={add} options={options} sx={{ maxWidth: 320 }} />
      {node && !node.type.startsWith('native.') && (
        <Box sx={{ display: 'grid', gap: 1.5, p: 2, border: `1px solid ${tokens.rule}`, borderRadius: 2 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
            <Typography variant="subtitle2">{title(node.type)}</Typography>
            <Button size="small" onClick={() => setSelected(null)}>Done</Button>
          </Box>
          {(PROPS[node.type] || []).map((name) => (
            <Property
              key={`${node.id}-${name}`} name={name} value={node.props?.[name]} registry={registry} pages={pages} surveys={surveys}
              onChange={(v) => onChange(updateNode(nodes, node.id, (n) => ({ ...n, props: { ...n.props, [name]: v } })))}
            />
          ))}
          {!(PROPS[node.type] || []).length && <Typography color="text.secondary">No settings. Add components inside it.</Typography>}
        </Box>
      )}
    </Box>
  );
}
