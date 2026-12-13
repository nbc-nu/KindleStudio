var isKindle = /Kindle|Silk|kfapwi|kfsowi/i.test(navigator.userAgent) || window.location.search.indexOf('kindle=1') > -1;
var elements = [];
var selectedId = null;
var draggedType = null;

window.onload = function() {
  if (isKindle) {
    document.body.className = 'kindle-active';
    initKindleReceiver();
  }
};

// ================= DRAG & DROP DA PALETA PARA A FOLHA =================
function onDragStartPalette(e, type) {
  draggedType = type;
}

function onDropCanvas(e) {
  e.preventDefault();
  if (!draggedType) return;
  var rect = document.getElementById('canvas').getBoundingClientRect();
  var x = Math.round(e.clientX - rect.left);
  var y = Math.round(e.clientY - rect.top);

  if (draggedType === 'text') {
    createWidget('text', 'Digite seu texto', x, y, 28);
  } else if (draggedType === 'hora') {
    createWidget('text', '{{HORA}}', x, y, 56);
  } else if (draggedType === 'data') {
    createWidget('text', '{{DATA}}', x, y, 26);
  } else if (draggedType === 'box') {
    createWidget('box', '', x, y, 220);
  } else if (draggedType === 'web') {
    captureWebSite(x, y);
  }
  draggedType = null;
}

function createWidget(type, content, x, y, size) {
  var id = 'el_' + Date.now();
  elements.push({ id: id, type: type, content: content, x: x, y: y, size: size, weight: 'bold' });
  selectedId = id;
  renderCanvas();
  openPropPanel();
}

// ================= CAPTURA DE SITE COM IFRAME + FOTO =================
function captureWebSite(x, y) {
  var url = prompt("Cole a URL do site para capturar (ex: https://wttr.in):", "https://wttr.in");
  if (!url) return;

  var iframe = document.getElementById('preview-iframe');
  iframe.style.display = 'block';
  iframe.src = url;
  showLoader("Carregando iframe e tirando foto para o Kindle...");

  var snapUrl = "https://thum.io" + url;
  var img = new Image();
  img.crossOrigin = "Anonymous";

  img.onload = function() {
    var c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    var ctx = c.getContext('2d');
    ctx.filter = 'grayscale(100%) contrast(155%)';
    ctx.drawImage(img, 0, 0);

    var id = 'el_' + Date.now();
    elements.push({ id: id, type: 'web', url: url, content: c.toDataURL('image/jpeg', 0.65), x: x, y: y, size: 420 });
    selectedId = id;
    iframe.style.display = 'none';
    iframe.src = 'about:blank';
    hideLoader();
    renderCanvas();
    openPropPanel();
  };

  img.onerror = function() {
    iframe.style.display = 'none';
    hideLoader();
    alert("Não foi possível tirar foto deste site.");
  };
  img.src = snapUrl;
}

function addImage(e) {
  var file = e.target.files[0];
  if (!file) return;
  var reader = new FileReader();
  reader.onload = function(evt) {
    var img = new Image();
    img.onload = function() {
      var c = document.createElement('canvas');
      var scale = Math.min(450 / img.width, 1);
      c.width = img.width * scale;
      c.height = img.height * scale;
      var ctx = c.getContext('2d');
      ctx.filter = 'grayscale(100%) contrast(145%)';
      ctx.drawImage(img, 0, 0, c.width, c.height);
      createWidget('img', c.toDataURL('image/jpeg', 0.65), 80, 80, c.width);
    };
    img.src = evt.target.result;
  };
  reader.readAsDataURL(file);
}

// ================= RENDERIZAÇÃO E ARRASTE NA FOLHA =================
function renderCanvas() {
  var canvas = document.getElementById('canvas');
  canvas.innerHTML = '';
  elements.forEach(function(el) {
    var div = document.createElement('div');
    div.className = 'widget' + (el.id === selectedId ? ' selected' : '');
    div.style.left = el.x + 'px';
    div.style.top = el.y + 'px';
    div.id = el.id;

    if (el.type === 'text') {
      div.style.fontSize = el.size + 'px';
      div.style.fontWeight = el.weight || 'bold';
      div.innerText = parseVariables(el.content);
    } else if (el.type === 'box') {
      div.className += ' widget-box';
      div.style.width = el.size + 'px';
      div.style.height = Math.round(el.size * 0.6) + 'px';
    } else {
      var img = document.createElement('img');
      img.src = el.content;
      img.style.width = el.size + 'px';
      div.appendChild(img);
    }

    div.onmousedown = function(e) { startMoveWidget(e, el); };
    canvas.appendChild(div);
  });
}

function startMoveWidget(e, el) {
  e.stopPropagation();
  selectedId = el.id;
  renderCanvas();
  openPropPanel();

  var startX = e.clientX - el.x;
  var startY = e.clientY - el.y;

  document.onmousemove = function(ev) {
    el.x = Math.max(0, Math.min(780, ev.clientX - startX));
    el.y = Math.max(0, Math.min(580, ev.clientY - startY));
    var dom = document.getElementById(el.id);
    if (dom) { dom.style.left = el.x + 'px'; dom.style.top = el.y + 'px'; }
  };
  document.onmouseup = function() {
    document.onmousemove = null;
    document.onmouseup = null;
  };
}

function openPropPanel() {
  var el = elements.find(function(i) { return i.id === selectedId; });
  if (!el) return;
  document.getElementById('prop-panel').style.display = 'flex';
  document.getElementById('prop-content').value = el.type === 'web' ? el.url : el.content;
  document.getElementById('prop-size').value = el.size;
  document.getElementById('prop-weight').value = el.weight || 'bold';
}

function updateSelected() {
  var el = elements.find(function(i) { return i.id === selectedId; });
  if (!el) return;
  if (el.type === 'text') el.content = document.getElementById('prop-content').value;
  el.size = parseInt(document.getElementById('prop-size').value) || el.size;
  el.weight = document.getElementById('prop-weight').value;
  renderCanvas();
}

function deleteSelected() {
  elements = elements.filter(function(i) { return i.id !== selectedId; });
  selectedId = null;
  document.getElementById('prop-panel').style.display = 'none';
  renderCanvas();
}

function clearCanvas() {
  elements = [];
  selectedId = null;
  document.getElementById('prop-panel').style.display = 'none';
  renderCanvas();
}

function deselectAll(e) {
  if (e.target.id === 'canvas' || e.target.className === 'workspace') {
    selectedId = null;
    document.getElementById('prop-panel').style.display = 'none';
    renderCanvas();
  }
}

// ================= CONEXÃO TEMPORÁRIA P2P (AUTO-DESTRUTIVA) =================
function initKindleReceiver() {
  var pin = Math.floor(1000 + Math.random() * 9000).toString();
  var peer = new Peer('kindle-drop-' + pin);

  peer.on('open', function() {
    document.getElementById('pairing-code').innerText = pin;
    document.getElementById('pairing-status').innerText = 'Pronto. Expira logo após receber.';
  });

  peer.on('connection', function(conn) {
    document.getElementById('pairing-status').innerText = 'Recebendo tela...';
    conn.on('data', function(data) {
      document.getElementById('pairing-box').style.display = 'none';
      renderKindleScreen(data.elements);
      conn.send('OK');
      setTimeout(function() { conn.close(); peer.destroy(); }, 500);
    });
  });

  peer.on('error', function() { setTimeout(initKindleReceiver, 500); });
}

function renderKindleScreen(els) {
  var screen = document.getElementById('kindle-screen');
  screen.innerHTML = '';
  for (var i = 0; i < els.length; i++) {
    var el = els[i];
    var div = document.createElement('div');
    div.className = 'widget';
    div.style.left = el.x + 'px';
    div.style.top = el.y + 'px';

    if (el.type === 'text') {
      div.style.fontSize = el.size + 'px';
      div.style.fontWeight = el.weight || 'bold';
      div.innerText = parseVariables(el.content);
    } else if (el.type === 'box') {
      div.className += ' widget-box';
      div.style.width = el.size + 'px';
      div.style.height = Math.round(el.size * 0.6) + 'px';
    } else {
      var img = document.createElement('img');
      img.src = el.content;
      img.style.width = el.size + 'px';
      div.appendChild(img);
    }
    screen.appendChild(div);
  }
}

function sendDirectToKindle() {
  var pin = prompt("Digite o código de 4 dígitos exibido no Kindle:");
  if (!pin || pin.trim().length !== 4) return;

  showLoader("Conectando ao Kindle (" + pin + ")...");
  var peer = new Peer();

  peer.on('open', function() {
    var conn = peer.connect('kindle-drop-' + pin.trim(), { reliable: true });
    var timeout = setTimeout(function() {
      hideLoader(); peer.destroy();
      alert("Kindle não encontrado ou código já expirado.");
    }, 8000);

    conn.on('open', function() {
      clearTimeout(timeout);
      document.getElementById('loader-text').innerText = "Enviando layout...";
      conn.send({ elements: elements });
    });

    conn.on('data', function(ack) {
      if (ack === 'OK') {
        hideLoader(); peer.destroy();
        alert("Enviado! Conexão encerrada e apagada.");
      }
    });
  });
}

function parseVariables(text) {
  var now = new Date();
  var hora = ('0' + now.getHours()).slice(-2) + ':' + ('0' + now.getMinutes()).slice(-2);
  var data = now.toLocaleDateString('pt-BR');
  return text.replace('{{HORA}}', hora).replace('{{DATA}}', data);
}

function showLoader(msg) {
  document.getElementById('loader-text').innerText = msg;
  document.getElementById('loader').style.display = 'flex';
}
function hideLoader() {
  document.getElementById('loader').style.display = 'none';
}
