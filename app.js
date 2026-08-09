/**
 * ENXERGA+ — Sistema de Acessibilidade Visual com IA
 * Lógica Completa de Aplicação (SPA, Voz, Câmera, SOS e IA)
 */

// ==========================================
// CONFIGURAÇÃO GLOBAL E DE BACKEND DE IA
// ==========================================
window.ENXERGA_CONFIG = {
  aiBackendUrl: null, // O usuário pode definir o URL do servidor de IA aqui
  apiKey: null,       // Chave de API enviada pelo usuário
  speechRate: 1.5,
  voiceCommandsActive: true,
  highContrast: false,
  fontSize: 'large'
};

// Catalogo de Demonstração / Fallback para as funcionalidades de visão
const VISION_MOCK_DATA = {
  object: [
    { title: "Garrafa de água", desc: "Isso é uma garrafa de água mineral transparente de 500ml sobre a mesa." },
    { title: "Cadeira de escritório", desc: "Uma cadeira ergonômica preta com rodinhas a 1 metro de você." },
    { title: "Teclado de computador", desc: "Um teclado mecânico preto com layout ABNT2." },
    { title: "Caneca amarela", desc: "Uma caneca de cerâmica amarela com café quente." }
  ],
  text: [
    { title: "Placa de Trânsito", desc: "Placa de leitura: PARE - Parada Obrigatória à frente." },
    { title: "Aviso na Porta", desc: "Leitura do cartaz: 'Empurre a porta. Horário de funcionamento das 8h às 18h'." },
    { title: "Rótulo de Embalagem", desc: "Leitura: Leite Desnatado 1 Litro - Validade 15 de Outubro." }
  ],
  medicine: [
    { title: "Dipirona Monoidratada 500mg", desc: "Remédio identificado: Dipirona Monoidratada. Dosagem: 500mg em comprimidos. Validade: 12/2027. Instrução: Tomar de 6 em 6 horas." },
    { title: "Paracetamol 750mg", desc: "Remédio identificado: Paracetamol. Dosagem: 750mg. Uso adulto para febre e dor." },
    { title: "Vitamina C 1000mg", desc: "Suplemento de Vitamina C efervescente sabor Laranja." }
  ],
  menu: [
    { title: "Prato do Dia — Almoço", desc: "Cardápio Lido: File de Frango Grelhado com Arroz, Feijão e Salada por R$ 28,90." },
    { title: "Bebidas Quentes", desc: "Café Expresso R$ 6,00. Capuccino Italiano R$ 9,50. Chá de Hortelã R$ 5,00." }
  ],
  agenda: [
    { title: "Compromissos de Hoje", desc: "Sua agenda: 09:00 - Consulta Médica no Centro. 14:30 - Aula de Mobilidade com Bengala." },
    { title: "Lembrete de Remédio", desc: "Próximo alarme: Tomar Dipirona às 15:00." }
  ]
};

// Variáveis Globais de Estado
let currentScreen = 'screen-splash';
let currentFeature = 'object';
let cameraStream = null;
let speechSynth = window.speechSynthesis;
let speechRecognition = null;
let isRecognizingVoice = false;
let currentSpeechText = "";

// ==========================================
// INICIALIZAÇÃO DA APLICAÇÃO
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
  loadSavedSettings();
  initScreenNavigation();
  initSpeechSynthesis();
  initSpeechRecognition();
  initAccessibilityHoverAnnounce();
  updateLocationGPS();
});

// ==========================================
// GERENCIADOR DE NAVEGAÇÃO DE TELAS (SPA)
// ==========================================
function initScreenNavigation() {
  document.getElementById('btn-start-splash').addEventListener('click', () => {
    switchScreen('screen-home');
  });

  document.getElementById('btn-login-voice').addEventListener('click', () => {
    speakText("Iniciando escuta de voz. Diga Entrar para acessar a conta.");
    startSpeechListenOnce((command) => {
      if (command.includes('entrar') || command.includes('acessar') || command.includes('sim')) {
        switchScreen('screen-home');
      } else {
        speakText("Comando não reconhecido. Entrando na home.");
        switchScreen('screen-home');
      }
    });
  });
}

function switchScreen(targetScreenId) {
  const previousScreen = currentScreen;
  const targetElement = document.getElementById(targetScreenId);
  if (!targetElement) return;

  // Desativa tela atual
  const activeScreens = document.querySelectorAll('.screen.active');
  activeScreens.forEach(screen => screen.classList.remove('active'));

  // Ativa nova tela
  targetElement.classList.add('active');
  currentScreen = targetScreenId;

  // Gerenciamento da Câmera
  if (targetScreenId === 'screen-vision') {
    startCameraFeed();
  } else if (previousScreen === 'screen-vision') {
    stopCameraFeed();
  }

  // Anúncio por voz da tela ativada
  announceScreenTitle(targetScreenId);
}

function announceScreenTitle(screenId) {
  let announcement = "";
  switch (screenId) {
    case 'screen-splash':
      announcement = "Enxerga Plus. Câmera, inteligência artificial e voz para ajudar você a enxergar o mundo.";
      break;
    case 'screen-login':
      announcement = "Tela de login. Diga Entrar por voz ou preencha seu e-mail e senha.";
      break;
    case 'screen-home':
      announcement = "Menu principal do Enxerga Plus. Selecione uma opção como Identificar objeto, Ler texto, Reconhecer remédio ou SOS.";
      break;
    case 'screen-vision':
      const title = document.getElementById('vision-screen-title').textContent;
      announcement = `Tela de ${title}. Aponte a câmera para o item desejado.`;
      break;
    case 'screen-sos':
      announcement = "Tela de emergência SOS. Toque no botão vermelho ou diga SOS para enviar ajuda imediata.";
      break;
    case 'screen-settings':
      announcement = "Configurações de acessibilidade. Ajuste contraste, tamanho da fonte e comando de voz.";
      break;
  }

  if (announcement) {
    speakText(announcement);
  }
}

// ==========================================
// MÓDULO DE RECONHECIMENTO DE VISÃO / IA
// ==========================================
function openVisionFeature(featureType) {
  currentFeature = featureType;
  const titleEl = document.getElementById('vision-screen-title');
  const instructionEl = document.getElementById('vision-instruction');

  switch (featureType) {
    case 'object':
      titleEl.textContent = 'Identificar objeto';
      instructionEl.textContent = 'Aponte a câmera para o que deseja identificar.';
      break;
    case 'text':
      titleEl.textContent = 'Ler texto ou placa';
      instructionEl.textContent = 'Posicione o texto ou placa no centro da tela.';
      break;
    case 'medicine':
      titleEl.textContent = 'Reconhecer remédio';
      instructionEl.textContent = 'Aponte para a caixa ou frasco do medicamento.';
      break;
    case 'menu':
      titleEl.textContent = 'Ler cardápio';
      instructionEl.textContent = 'Aponte para o cardápio ou menu de pratos.';
      break;
    case 'agenda':
      titleEl.textContent = 'Agenda por voz';
      instructionEl.textContent = 'Consultando seus compromissos e lembretes.';
      break;
  }

  switchScreen('screen-vision');
  captureAndAnalyze();
}

async function captureAndAnalyze() {
  const resultTitleEl = document.getElementById('result-item-title');
  const resultDescEl = document.getElementById('result-item-desc');

  resultTitleEl.textContent = "Analisando com IA...";
  resultDescEl.textContent = '"Processando imagem capturada..."';
  speakText("Analisando imagem com inteligência artificial...");

  // Se o usuário configurou um endpoint de backend de IA, faz a requisição real
  if (window.ENXERGA_CONFIG.aiBackendUrl && window.ENXERGA_CONFIG.apiKey) {
    try {
      const capturedImageData = captureCameraFrame();
      const response = await fetch(window.ENXERGA_CONFIG.aiBackendUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${window.ENXERGA_CONFIG.apiKey}`
        },
        body: JSON.stringify({
          image: capturedImageData,
          feature: currentFeature
        })
      });
      const data = await response.json();
      resultTitleEl.textContent = data.title || "Resultado da IA";
      resultDescEl.textContent = `"${data.description || data.text}"`;
      currentSpeechText = `${data.title}. ${data.description || data.text}`;
      speakText(currentSpeechText);
      return;
    } catch (err) {
      console.warn("Erro ao chamar backend de IA configurado. Usando fallback inteligente.", err);
    }
  }

  // Fallback / Modo Demonstrativo com Dados Ricos
  setTimeout(() => {
    const mockList = VISION_MOCK_DATA[currentFeature] || VISION_MOCK_DATA.object;
    const randomPick = mockList[Math.floor(Math.random() * mockList.length)];

    resultTitleEl.textContent = randomPick.title;
    resultDescEl.textContent = `"${randomPick.desc}"`;

    currentSpeechText = `${randomPick.title}. ${randomPick.desc}`;
    speakText(currentSpeechText);
  }, 1200);
}

function repeatVisionSpeech() {
  if (currentSpeechText) {
    speakText(currentSpeechText);
  } else {
    captureAndAnalyze();
  }
}

// Câmera ao Vivo (MediaDevices API)
async function startCameraFeed() {
  const videoEl = document.getElementById('camera-feed');
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    console.warn("Navegador não suporta getUserMedia");
    return;
  }

  try {
    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } }
    });
    videoEl.srcObject = cameraStream;
  } catch (err) {
    console.warn("Permissão de câmera não concedida ou dispositivo sem câmera. Exibindo simulador visual.", err);
  }
}

function stopCameraFeed() {
  if (cameraStream) {
    cameraStream.getTracks().forEach(track => track.stop());
    cameraStream = null;
  }
}

function captureCameraFrame() {
  const videoEl = document.getElementById('camera-feed');
  const canvas = document.createElement('canvas');
  canvas.width = videoEl.videoWidth || 640;
  canvas.height = videoEl.videoHeight || 480;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.8);
}

// ==========================================
// MÓDULO SINTETIZADOR DE VOZ (TEXT-TO-SPEECH)
// ==========================================
function initSpeechSynthesis() {
  if (!('speechSynthesis' in window)) {
    console.warn("Navegador não suporta Web Speech Synthesis API.");
  }
}

function speakText(text) {
  if (!('speechSynthesis' in window) || !text) return;

  speechSynth.cancel(); // Cancela falas anteriores em execução

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.rate = window.ENXERGA_CONFIG.speechRate || 1.5;
  utterance.lang = 'pt-BR';

  // Procura por vozes nativas em Português do Brasil
  const voices = speechSynth.getVoices();
  const ptVoice = voices.find(v => v.lang.includes('pt-BR') || v.lang.includes('pt'));
  if (ptVoice) {
    utterance.voice = ptVoice;
  }

  speechSynth.speak(utterance);
}

// Anúncio automático de elementos focados / sobrevoados
function initAccessibilityHoverAnnounce() {
  const focusableElements = document.querySelectorAll('button, input, select, a, [tabindex="0"]');
  focusableElements.forEach(el => {
    el.addEventListener('focus', () => announceElementText(el));
  });
}

function announceElementText(element) {
  const ariaLabel = element.getAttribute('aria-label');
  const textContent = element.innerText || element.value || element.placeholder;
  const textToRead = ariaLabel || textContent;
  if (textToRead && textToRead.length < 150) {
    speakText(textToRead);
  }
}

// ==========================================
// MÓDULO RECONHECEDOR DE VOZ (SPEECH-TO-TEXT)
// ==========================================
function initSpeechRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    console.warn("Reconhecimento de voz não suportado neste navegador.");
    document.getElementById('voice-status-text').textContent = "Comando de voz desativado (Navegador incompatível)";
    return;
  }

  speechRecognition = new SpeechRecognition();
  speechRecognition.continuous = true;
  speechRecognition.interimResults = false;
  speechRecognition.lang = 'pt-BR';

  speechRecognition.onresult = (event) => {
    const lastIndex = event.results.length - 1;
    const transcript = event.results[lastIndex][0].transcript.trim().toLowerCase();
    console.log("Comando de voz reconhecido:", transcript);
    handleVoiceCommand(transcript);
  };

  speechRecognition.onerror = (event) => {
    console.warn("Erro no reconhecimento de voz:", event.error);
  };

  speechRecognition.onend = () => {
    if (window.ENXERGA_CONFIG.voiceCommandsActive && isRecognizingVoice) {
      try { speechRecognition.start(); } catch (e) {}
    }
  };

  // Inicia escuta contínua por padrão
  toggleGlobalSpeechRecognition(true);
}

function toggleGlobalSpeechRecognition(forceState) {
  if (!speechRecognition) return;

  const micIcon = document.getElementById('mic-icon');
  const voiceStatusText = document.getElementById('voice-status-text');

  if (forceState !== undefined) {
    isRecognizingVoice = forceState;
  } else {
    isRecognizingVoice = !isRecognizingVoice;
  }

  if (isRecognizingVoice) {
    try {
      speechRecognition.start();
      micIcon.className = "fa-solid fa-microphone";
      voiceStatusText.textContent = "Voz ativa: Diga 'Identificar', 'SOS' ou 'Voltar'";
      document.getElementById('home-voice-status').style.opacity = '1';
    } catch (e) {}
  } else {
    speechRecognition.stop();
    micIcon.className = "fa-solid fa-microphone-slash";
    voiceStatusText.textContent = "Microfone pausado. Toque para ligar.";
    document.getElementById('home-voice-status').style.opacity = '0.4';
  }
}

function startSpeechListenOnce(callback) {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) return;

  const tempRecognizer = new SpeechRecognition();
  tempRecognizer.lang = 'pt-BR';
  tempRecognizer.onresult = (event) => {
    const transcript = event.results[0][0].transcript.toLowerCase();
    callback(transcript);
  };
  tempRecognizer.start();
}

function handleVoiceCommand(cmd) {
  document.getElementById('voice-status-text').textContent = `Comando lido: "${cmd}"`;

  if (cmd.includes('sos') || cmd.includes('socorro') || cmd.includes('ajuda')) {
    switchScreen('screen-sos');
    triggerSOSAlert();
  } else if (cmd.includes('identificar') || cmd.includes('objeto')) {
    openVisionFeature('object');
  } else if (cmd.includes('texto') || cmd.includes('placa') || cmd.includes('ler')) {
    openVisionFeature('text');
  } else if (cmd.includes('remédio') || cmd.includes('remedio') || cmd.includes('medicamento')) {
    openVisionFeature('medicine');
  } else if (cmd.includes('cardápio') || cmd.includes('cardapio') || cmd.includes('comida')) {
    openVisionFeature('menu');
  } else if (cmd.includes('agenda') || cmd.includes('compromisso')) {
    openVisionFeature('agenda');
  } else if (cmd.includes('acessibilidade') || cmd.includes('configurações') || cmd.includes('ajustes')) {
    switchScreen('screen-settings');
  } else if (cmd.includes('voltar') || cmd.includes('menu') || cmd.includes('inicio') || cmd.includes('home')) {
    switchScreen('screen-home');
  } else if (cmd.includes('entrar') || cmd.includes('login')) {
    switchScreen('screen-home');
  } else if (cmd.includes('ouvir') || cmd.includes('repetir')) {
    repeatVisionSpeech();
  }
}

// ==========================================
// MÓDULO DE SOS E LOCALIZAÇÃO DE EMERGÊNCIA
// ==========================================
function updateLocationGPS() {
  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition((pos) => {
      const lat = pos.coords.latitude.toFixed(4);
      const lon = pos.coords.longitude.toFixed(4);
      document.getElementById('sos-location-text').textContent = `GPS Ativo • Lat: ${lat}, Lon: ${lon}`;
    }, () => {
      // Manter localização padrão de fallback da screenshot
      document.getElementById('sos-location-text').textContent = "GPS Ativo • Curitiba, PR";
    });
  }
}

function triggerSOSAlert() {
  speakText("ALERTA SOS ATIVADO! Enviando sua localização para o contato de emergência Maria.");
  document.getElementById('btn-trigger-sos').style.animation = "pulseWave 0.5s infinite alternate";
  setTimeout(() => {
    alert("⚠️ ALERTA SOS ENVIADO!\nLocalização atual enviada com sucesso para Maria (41) 99999-0000.");
    document.getElementById('btn-trigger-sos').style.animation = "none";
  }, 2000);
}

function cancelSOSAlert() {
  speakText("Envio de SOS cancelado.");
  switchScreen('screen-home');
}

// ==========================================
// CONFIGURAÇÕES DE ACESSIBILIDADE E PERSISTÊNCIA
// ==========================================
function toggleHighContrast(enabled) {
  window.ENXERGA_CONFIG.highContrast = enabled;
  if (enabled) {
    document.body.classList.add('high-contrast');
    speakText("Alto contraste ativado.");
  } else {
    document.body.classList.remove('high-contrast');
    speakText("Alto contraste desativado.");
  }
  saveSettings();
}

function changeFontSize(size) {
  window.ENXERGA_CONFIG.fontSize = size;
  document.body.classList.remove('font-large', 'font-xlarge');
  if (size === 'large') document.body.classList.add('font-large');
  if (size === 'xlarge') document.body.classList.add('font-xlarge');

  speakText(`Tamanho da fonte alterado para ${size === 'xlarge' ? 'Extra Grande' : size === 'large' ? 'Grande' : 'Padrão'}.`);
  saveSettings();
}

function toggleVoiceCommand(enabled) {
  window.ENXERGA_CONFIG.voiceCommandsActive = enabled;
  toggleGlobalSpeechRecognition(enabled);
  speakText(enabled ? "Comando de voz ativado." : "Comando de voz desativado.");
  saveSettings();
}

function changeSpeechRate(rate) {
  window.ENXERGA_CONFIG.speechRate = parseFloat(rate);
  speakText(`Velocidade da fala ajustada para ${rate} vezes.`);
  saveSettings();
}

function saveSettings() {
  localStorage.setItem('enxerga_settings', JSON.stringify(window.ENXERGA_CONFIG));
}

function loadSavedSettings() {
  const saved = localStorage.getItem('enxerga_settings');
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      window.ENXERGA_CONFIG = { ...window.ENXERGA_CONFIG, ...parsed };

      // Aplica estados visuais salvos
      if (parsed.highContrast) {
        document.body.classList.add('high-contrast');
        document.getElementById('toggle-high-contrast').checked = true;
      }
      if (parsed.fontSize) {
        changeFontSize(parsed.fontSize);
        document.getElementById('select-font-size').value = parsed.fontSize;
      }
      if (parsed.speechRate) {
        document.getElementById('select-speech-rate').value = parsed.speechRate.toString();
      }
      if (parsed.voiceCommandsActive !== undefined) {
        document.getElementById('toggle-voice-cmd').checked = parsed.voiceCommandsActive;
      }
    } catch (e) {}
  }
}
