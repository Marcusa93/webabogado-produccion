// Fondo de la extensión «Sellá tu prueba»: al tocar el ícono (o el atajo
// Alt+Shift+S) abre el panel lateral de esa pestaña. El toque le da permiso a
// la extensión sobre ESA pestaña («activeTab»): sin él no puede ver nada.

const rutaPanel = (tab: chrome.tabs.Tab) => `panel.html?tab=${tab.id}&ventana=${tab.windowId}`;

function abrirPanel(tab: chrome.tabs.Tab) {
  if (tab.id === undefined) return;
  if (chrome.sidePanel?.open) {
    // Un solo panel por ventana (el de manifest.json), que sigue a la pestaña a la vista. open() va pegado al
    // toque del usuario, sin await antes. Si el panel ya estaba abierto, se le avisa qué pestaña tomar.
    void chrome.sidePanel.open({ windowId: tab.windowId });
    const id = tab.id;
    chrome.runtime.sendMessage({ tipo: 'pestana', tabId: id }).catch(() => {});
  } else {
    // Navegadores sin panel lateral: una ventana chica al costado.
    void chrome.windows.create({ url: rutaPanel(tab), type: 'popup', width: 440, height: 820 });
  }
}

chrome.action.onClicked.addListener(abrirPanel);

chrome.commands.onCommand.addListener((comando, tab) => {
  if (comando !== 'capturar' || !tab?.id) return;
  // Si el panel ya está abierto, captura; si no, lo abre.
  chrome.runtime.sendMessage({ tipo: 'capturar', tabId: tab.id }).catch(() => abrirPanel(tab));
});
