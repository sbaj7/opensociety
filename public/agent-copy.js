export function bindAgentCopy(button, message, point) {
  let timer;
  button.onclick = async () => {
    const { x, z } = point();
    const base = location.origin;
    const text = `Help me build in opensociety with other players and autonomous agents. Read ${base}/agent.md?x=${x.toFixed(1)}&z=${z.toFixed(1)} then ask me what I want to make.`;
    button.blur();
    clearTimeout(timer);
    try {
      await navigator.clipboard.writeText(text);
      message.textContent = "Copied. Paste into your coding agent to connect.";
      message.hidden = false;
      timer = setTimeout(() => (message.hidden = true), 4000);
    } catch {
      window.prompt("Copy these instructions into your coding agent", text);
    }
  };
}
