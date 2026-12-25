export function hardenBrowser(): void {
  document.addEventListener(
    "contextmenu",
    (event) => {
      event.preventDefault();
    },
    true
  );

  document.addEventListener(
    "keydown",
    (event) => {
      if (event.key === "F12") {
        event.preventDefault();
      }
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key === "I") {
        event.preventDefault();
      }
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key === "J") {
        event.preventDefault();
      }
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key === "C") {
        event.preventDefault();
      }
      if ((event.ctrlKey || event.metaKey) && event.key === "U") {
        event.preventDefault();
      }
      if ((event.ctrlKey || event.metaKey) && event.key === "S") {
        event.preventDefault();
      }
    },
    true
  );

  const threshold = 160;
  let devtoolsDetected = false;
  const check = () => {
    const start = performance.now();
    debugger;
    const end = performance.now();
    if (end - start > threshold) {
      if (!devtoolsDetected) {
        devtoolsDetected = true;
        const existing = document.getElementById("devtools-block");
        if (!existing) {
          const block = document.createElement("div");
          block.id = "devtools-block";
          block.style.position = "fixed";
          block.style.inset = "0";
          block.style.zIndex = "2147483647";
          block.style.background = "#fdecea";
          block.style.color = "#b00020";
          block.style.fontFamily = "system-ui, -apple-system, sans-serif";
          block.style.padding = "24px";
          block.style.maxWidth = "640px";
          block.style.margin = "60px auto";
          block.style.border = "1px solid #b00020";
          block.style.borderRadius = "10px";
          block.style.textAlign = "center";
          block.innerHTML = `
            <h2 style="margin-top:0">Truy cập bị chặn</h2>
            <p>Công cụ phát triển (DevTools) đã được phát hiện. Vui lòng đóng công cụ này và tải lại trang để tiếp tục.</p>
          `;
          document.body.appendChild(block);
        }
      }
    } else {
      devtoolsDetected = false;
      const block = document.getElementById("devtools-block");
      if (block) block.remove();
    }
  };
  setInterval(check, 1000);
  check();

  if (typeof window.console !== "undefined") {
    const noop = () => {};
    for (const method of ["log", "debug", "info", "warn", "error", "table", "dir", "group", "groupEnd"]) {
      (window.console as any)[method] = noop;
    }
  }
}
