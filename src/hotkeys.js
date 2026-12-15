import { fromUint8Array } from 'js-base64';
export function shortcuts(e, actions, choose, tools, close, drop, blocked) {
  const s = e.state;
  const writing = (t) => t?.matches?.('input,textarea,[contenteditable=true]') || s.editingTextId;
  let copy, hand;
  const keys = {
    n: actions.new,
    o: actions.open,
    s: actions.save,
    e: actions.export,
    z: () => e.undoAction(),
    Z: () => e.redoAction(),
    d: () => e.duplicateSelected(),
    g: () => e.groupSelected(),
    G: () => e.ungroupSelected(),
    a: () => e.selectAll(),
    '=': () => e.zoomToLevel(s.zoom * 1.2),
    '-': () => e.zoomToLevel(s.zoom / 1.2),
    0: () => e.zoomTo100(),
    ']': () => e.bringForward(),
    '[': () => e.sendBackward()
  };
  window.menu = (k) => {
    if (writing(document.activeElement) && !s.editingTextId && ['z', 'Z'].includes(k))
      document.execCommand(k === 'z' ? 'undo' : 'redo');
    else keys[k]?.();
  };
  window.addEventListener('keydown', (ev) => {
    if (blocked() || ev.isComposing || writing(ev.target)) return;
    const k = ev.key,
      mod = ev.metaKey || ev.ctrlKey,
      a = ev.shiftKey ? 10 : 1;
    if (k === 'Escape') {
      if (close()) return;
      if (s.nodeEditState) e.exitNodeEditMode(true);
      else if (s.penState) e.penCommit(false);
      else {
        e.clearSelection();
        e.setTool('SELECT');
      }
    } else if (mod && keys[k]) keys[k]();
    else if (mod) return;
    else if (k === ' ') {
      if (!hand) {
        hand = s.activeTool;
        e.setTool('HAND', { held: true });
      }
    } else if (k === 'Delete' || k === 'Backspace') e.deleteSelected();
    else if (k === 'Enter' && s.penState) e.penCommit(false);
    else if (ev.shiftKey && ev.code === 'Digit1') e.zoomToFit();
    else if (ev.shiftKey && ev.code === 'Digit2') e.zoomToSelection();
    else if (k === 'ArrowLeft') e.nudgeSelected(-a, 0);
    else if (k === 'ArrowRight') e.nudgeSelected(a, 0);
    else if (k === 'ArrowDown') e.nudgeSelected(0, a);
    else if (k === 'ArrowUp') e.nudgeSelected(0, -a);
    else if (ev.shiftKey && k === 'A') e.wrapInAutoLayout();
    else if (k === 'Tab') actions.collapse();
    else {
      const t = tools.find((t) => t[2] === k.toUpperCase());
      if (!t) return;
      choose(t[0]);
    }
    ev.preventDefault();
  });
  const release = () => {
    if (hand) e.setTool(hand);
    hand = null;
  };
  window.addEventListener('keyup', (ev) => {
    if (ev.key === ' ') release();
  });
  window.addEventListener('blur', release);
  for (const event of ['copy', 'cut'])
    window.addEventListener(event, (ev) => {
      if (blocked() || writing(ev.target) || !s.selectedIds.size) return;
      ev.preventDefault();
      ev.clipboardData.setData(
        'text/plain',
        'AND-Go · ' +
          e
            .getSelectedNodes()
            .map((n) => n.name)
            .join(', ')
      );
      copy = e.prepareCopy().then((v) => v.snapshot);
      if (event === 'cut') e.deleteSelected();
    });
  window.addEventListener('paste', async (ev) => {
    if (blocked() || writing(ev.target)) return;
    ev.preventDefault();
    const data = ev.clipboardData,
      t = data.getData('text/plain');
    if (data.files.length)
      await drop({
        file: fromUint8Array(new Uint8Array(await data.files[0].arrayBuffer())),
        name: data.files[0].name
      });
    else if (copy && t.startsWith('AND-Go · ')) await e.pasteSnapshot(await copy);
    else if (t.trim().startsWith('<svg'))
      await drop({ file: fromUint8Array(new TextEncoder().encode(t)), name: '粘贴.svg' });
    else if (t) {
      const v = e.getViewportSize(),
        p = e.screenToCanvas(v.width / 2, v.height / 2);
      await e.pasteText(t, p.x, p.y);
    }
  });
}
