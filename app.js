var isKindle = /Kindle|Silk|kfapwi|kfsowi/i.test(navigator.userAgent) || window.location.search.indexOf('kindle=1') > -1;
var elements = [];
var selectedId = null;

window.onload = function() {
  if (isKindle) {
    document.body.className = 'kindle-active';
    initKindleReceiver();
  }
};

// ================= MODO KINDLE: RECEBE E AUTO-DESTRÓI A CONEXÃO =================
function initKindleReceiver() {
  var pin = Math.floor(1000 + Math.random() * 9000).toString();
  var peerId = 'kindle-drop-' + pin;
  var peer = new Peer(peerId);

  peer.on('open', function() {
    document.getElementById('pairing-code').innerText = pin;
    document.getElementById('pairing-status').innerText = 'Pronto. O código expira após o envio.';
  });

  peer.on('connection', function(conn) {
    document.getElementById('pairing-status').innerText = 'Recebendo dados...';
    
    conn.on('data', function(data) {
      document.getElementById('pairing-box').style.display = 'none';
      renderKindleScreen(data.elements);

      conn.send('OK');
      setTimeout(function() {
        conn.close();
        peer.destroy();
      }, 500);
    });
  });

  peer.on('error', function() {
    setTimeout(initKindleReceiver, 500);
  });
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
      div.style.fontWeight = 'bold';
      div.innerText = parseVariables(el.content);
    } else {
      var img = document.createElement('img');
      img.src = el.content;
      img.style.width = el.size + 'px';
      div.appendChild(img);
    }
    screen.appendChild(div);
  }
}

// ================= MODO PC: ENVIO DIRETO P2P =================
function sendDirectToKindle() {
  var pin = prompt("Digite o código de 4 dígitos que aparece na tela do Kindle:");
  if (!pin || pin.trim().length !== 4) return;

  showLoader("Conectando diretamente ao Kindle (" + pin + ")...");

  var peer = new Peer();
  peer.on('open', function() {
    var conn = peer.connect('kindle-drop-' + pin.trim(), { reliable: true });

    var timeout = setTimeout(function() {
      hideLoader();
      peer.destroy();
      alert("Kindle não encontrado ou código já expirado. Atualize a página no Kindle.");
    }, 8000);

    conn.on('open', function() {
      clearTimeout(timeout);
      document.getElementById('loader-text').innerText = "Transferindo página...";
      conn.send({ elements: elements });
    });

    conn.on('data', function(ack) {
      if (ack === 'OK') {
        hideLoader();
        peer.destroy();
        alert("Transferência concluída! A conexão foi encerrada e apagada.");
      }
    });
  });
}

// ================= FUNÇÕES DO EDITOR (PC) =================
function addText() {
  elements.push({ id: 'el_' + Date.now(), type: 'text', content: 'Novo Texto', x: 40, y: 40, size: 28 });
  renderCanvas();
}

function addVar(variable) {
  elements.push({ id: 'el_' + Date.now(), type: 'text', content: variable, x: 50, y: 100, size: 42 });
  renderCanvas();
}

function addWebFrame() {
  var url = prompt("URL do site (ex: https://wttr.in):", "https://wttr.in");
  if (!url) return;

  showLoader("Carregando site e tirando foto para o Kindle...");
  var snapUrl = "https://thum.io" + url;
  
  var img = new Image();
  img.crossOrigin = "Anonymous";
  img.onload = function() {
    var c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    var ctx = c.getContext('2d');
    ctx.filter = 'grayscale(100%) contrast(150%)';
    ctx.drawImage(img, 0, 0);
    
    var dataUrl = c.toDataURL('image/jpeg', 0.65);
    elements.push({ id: 'el_' + Date.now(), type: 'web', url: url, content: dataUrl, x: 10, y: 120, size: 580 });
    hideLoader();
    renderCanvas();
  };
  img.onerror = function() {
    hideLoader();
    alert("Não foi possível capturar esse site.");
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
      ctx.filter = 'grayscale(100%) contrast(140%)';
      ctx.drawImage(img, 0, 0, c.width, c.height);
      elements.push({ id: 'el_' + Date.now(), type: 'img', content: c.toDataURL('image/jpeg', 0.65), x: 50, y: 200, size: c.width });
      renderCanvas();
    };
    img.src = evt.target.result;
  };
  reader.readAsDataURL(file);
}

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
      div.style.fontWeight = 'bold';
      div.innerText = parseVariables(el.content);
    } else {
      var img = document.createElement('img');
      img.src = el.content;
      img.style.width = el.size + 'px';
      div.appendChild(img);
    }

    div.onmousedown = function(e) { startDrag(e, el); };
    canvas.appendChild(div);
  });
}

function startDrag(e, el) {
  e.stopPropagation();
  selectedId = el.id;
  document.getElementById('prop-panel').style.display = 'block';
  document.getElementById('prop-content').value = el.type === 'web' ? el.url : el.content;
  document.getElementById('prop-size').value = el.size;
  renderCanvas();

  var startX = e.clientX - el.x;
  var startY = e.clientY - el.y;

  document.onmousemove = function(ev) {
    el.x = Math.max(0, Math.min(580, ev.clientX - startX));
    el.y = Math.max(0, Math.min(780, ev.clientY - startY));
    var domEl = document.getElementById(el.id);
    if (domEl) { domEl.style.left = el.x + 'px'; domEl.style.top = el.y + 'px'; }
  };
  document.onmouseup = function() {
    document.onmousemove = null;
    document.onmouseup = null;
  };
}

function updateSelected() {
  var el = elements.find(function(item) { return item.id === selectedId; });
  if (!el) return;
  var val = document.getElementById('prop-content').value;
  if (el.type === 'text') el.content = val;
  el.size = parseInt(document.getElementById('prop-size').value) || el.size;
  renderCanvas();
}

function deleteSelected() {
  elements = elements.filter(function(item) { return item.id !== selectedId; });
  selectedId = null;
  document.getElementById('prop-panel').style.display = 'none';
  renderCanvas();
}

function deselectAll(e) {
  if (e.target.id === 'canvas') {
    selectedId = null;
    document.getElementById('prop-panel').style.display = 'none';
    renderCanvas();
  }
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
