/* ============================================================================
   SCRIPT.JS
   Lógica do slider de verificação "arraste para confirmar".
   Compatível com Mouse, Touch e Pointer Events (Chrome, Safari, Firefox, Edge,
   iPhone e Android) através da API unificada de Pointer Events.
   ============================================================================ */

(function () {
  "use strict";

  /* ==========================================================================
     CONFIGURAÇÃO — altere a URL de redirecionamento aqui
     ========================================================================== */
  const REDIRECT_URL = "https://t.me/TainaPrivacy_Bot";

  /* Tempo (em ms) de espera após concluir a verificação antes de redirecionar */
  const REDIRECT_DELAY = 800;

  /* Percentual mínimo de arraste para considerar a verificação concluída */
  const SUCCESS_THRESHOLD = 0.96;

  /* ==========================================================================
     REFERÊNCIAS DO DOM
     ========================================================================== */
  const card = document.getElementById("verifyCard");
  const slider = document.getElementById("slider");
  const handle = document.getElementById("sliderHandle");
  const handleContent = document.getElementById("sliderHandleContent");
  const fill = document.getElementById("sliderFill");
  const label = document.getElementById("sliderLabel");

  /* ==========================================================================
     ESTADO INTERNO DO SLIDER
     ========================================================================== */
  const state = {
    isDragging: false,   // true enquanto o usuário mantém o ponteiro pressionado
    isCompleted: false,  // true assim que a verificação é confirmada (trava o slider)
    startX: 0,           // posição X do ponteiro no início do arraste
    startLeft: 0,         // posição "left" do botão no início do arraste
    currentLeft: 0,       // posição "left" atual do botão (em px)
    minLeft: 0,           // limite esquerdo permitido para o botão
    maxLeft: 0,           // limite direito permitido para o botão
    pointerId: null       // id do ponteiro ativo, para suportar múltiplos toques
  };

  /* ==========================================================================
     UTILITÁRIOS
     ========================================================================== */

  // Restringe um valor numérico entre um mínimo e um máximo
  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  // Calcula os limites de movimento do botão com base no tamanho atual do trilho
  function recalculateBounds() {
    const sliderRect = slider.getBoundingClientRect();
    const handleRect = handle.getBoundingClientRect();
    const handleWidth = handleRect.width || handle.offsetWidth;

    // Margem interna igual à distância inicial do botão até a borda esquerda (6px definido no CSS)
    const edgeGap = 6;

    state.minLeft = edgeGap;
    state.maxLeft = sliderRect.width - handleWidth - edgeGap;
  }

  // Aplica a posição visual do botão e a largura do preenchimento
  function renderPosition(leftPx) {
    handle.style.left = leftPx + "px";

    const travelRange = state.maxLeft - state.minLeft;
    const progress = travelRange > 0 ? (leftPx - state.minLeft) / travelRange : 0;
    const fillWidth = clamp(progress, 0, 1) * 100;

    // A largura do preenchimento acompanha o centro do botão para um visual mais cheio
    const handleCenterPercent = ((leftPx + handle.offsetWidth / 2) / slider.offsetWidth) * 100;
    fill.style.width = clamp(handleCenterPercent, 0, 100) + "%";

    return progress;
  }

  /* ==========================================================================
     INÍCIO DO ARRASTE
     ========================================================================== */
  function handlePointerDown(event) {
    if (state.isCompleted) return; // impede novo arraste após sucesso

    recalculateBounds();

    state.isDragging = true;
    state.pointerId = event.pointerId;
    state.startX = event.clientX;
    state.startLeft = parseFloat(handle.style.left) || state.minLeft;
    state.currentLeft = state.startLeft;

    // Captura o ponteiro para continuar recebendo eventos mesmo fora do botão
    handle.setPointerCapture(event.pointerId);

    // Remove qualquer transição de "retorno" residual para o drag ser 1:1 com o dedo/mouse
    handle.classList.remove("is-returning");
    fill.classList.remove("is-returning");

    slider.classList.add("is-dragging");
    handle.classList.add("is-dragging");
    label.style.opacity = "0.35";

    event.preventDefault();
  }

  /* ==========================================================================
     MOVIMENTO DURANTE O ARRASTE
     ========================================================================== */
  function handlePointerMove(event) {
    if (!state.isDragging || event.pointerId !== state.pointerId) return;

    const deltaX = event.clientX - state.startX;
    const newLeft = clamp(state.startLeft + deltaX, state.minLeft, state.maxLeft);

    state.currentLeft = newLeft;

    // Atualiza a interface em tempo real, sem transições (60 FPS via requestAnimationFrame)
    window.requestAnimationFrame(() => {
      const progress = renderPosition(newLeft);

      // Feedback visual leve quando o usuário se aproxima do final
      if (progress > 0.7) {
        label.style.opacity = String(0.15 * (1 - progress) / 0.3);
      }
    });
  }

  /* ==========================================================================
     FIM DO ARRASTE — decide entre sucesso ou retorno suave
     ========================================================================== */
  function handlePointerUp(event) {
    if (!state.isDragging || event.pointerId !== state.pointerId) return;

    state.isDragging = false;
    slider.classList.remove("is-dragging");
    handle.classList.remove("is-dragging");

    try {
      handle.releasePointerCapture(event.pointerId);
    } catch (err) {
      /* Ignora caso o ponteiro já tenha sido liberado pelo navegador */
    }

    const travelRange = state.maxLeft - state.minLeft;
    const progress = travelRange > 0 ? (state.currentLeft - state.minLeft) / travelRange : 0;

    if (progress >= SUCCESS_THRESHOLD) {
      completeVerification();
    } else {
      returnToStart();
    }
  }

  /* ==========================================================================
     ANIMAÇÃO DE RETORNO — volta suavemente ao início com easing
     ========================================================================== */
  function returnToStart() {
    handle.classList.add("is-returning");
    fill.classList.add("is-returning");

    handle.style.left = state.minLeft + "px";
    fill.style.width = "0%";
    label.style.opacity = "1";

    // Remove as classes de transição depois que a animação termina,
    // para que o próximo arraste volte a ser 1:1 com o ponteiro
    window.setTimeout(() => {
      handle.classList.remove("is-returning");
      fill.classList.remove("is-returning");
    }, 650);
  }

  /* ==========================================================================
     CONCLUSÃO DA VERIFICAÇÃO — trava o botão, aplica visual de sucesso e redireciona
     ========================================================================== */
  function completeVerification() {
    if (state.isCompleted) return; // impede múltiplos disparos
    state.isCompleted = true;

    // Trava o botão exatamente no final do trilho
    handle.classList.add("is-returning");
    handle.style.left = state.maxLeft + "px";
    fill.style.width = "100%";

    // Aplica classes visuais de sucesso (brilho no slider, escala no cartão)
    slider.classList.add("is-success");
    card.classList.add("is-success");
    handle.classList.add("bounce-success");

    // Troca o conteúdo do botão de seta para check
    handleContent.textContent = "✓";
    label.textContent = "Verificado com sucesso";

    // Desabilita futuras interações no botão
    handle.style.cursor = "default";
    handle.setAttribute("aria-disabled", "true");

    // Após o pequeno atraso, redireciona para a URL configurada
    window.setTimeout(() => {
      window.location.href = REDIRECT_URL;
    }, REDIRECT_DELAY);
  }

  /* ==========================================================================
     REAJUSTE EM CASO DE REDIMENSIONAMENTO DA JANELA
     ========================================================================== */
  function handleResize() {
    if (state.isDragging) return;

    recalculateBounds();

    if (state.isCompleted) {
      // Mantém o botão travado no final mesmo após redimensionar
      handle.style.left = state.maxLeft + "px";
      fill.style.width = "100%";
    } else {
      // Garante que o botão volte à posição inicial correta
      handle.style.left = state.minLeft + "px";
      fill.style.width = "0%";
    }
  }

  /* ==========================================================================
     INICIALIZAÇÃO
     ========================================================================== */
  function init() {
    recalculateBounds();
    handle.style.left = state.minLeft + "px";

    // Pointer Events cobrem mouse, touch e caneta em um único conjunto de listeners
    handle.addEventListener("pointerdown", handlePointerDown, { passive: false });
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerup", handlePointerUp, { passive: true });
    window.addEventListener("pointercancel", handlePointerUp, { passive: true });

    // Recalcula os limites do trilho ao redimensionar a tela (rotação, resize, etc.)
    window.addEventListener("resize", handleResize);

    // Suporte a teclado por acessibilidade: setas movem o botão em pequenos incrementos
    handle.addEventListener("keydown", handleKeyboardControl);
  }

  /* ==========================================================================
     ACESSIBILIDADE — controle opcional via teclado (setas esquerda/direita)
     ========================================================================== */
  function handleKeyboardControl(event) {
    if (state.isCompleted) return;

    const step = 24;
    let newLeft = parseFloat(handle.style.left) || state.minLeft;

    if (event.key === "ArrowRight") {
      newLeft = clamp(newLeft + step, state.minLeft, state.maxLeft);
    } else if (event.key === "ArrowLeft") {
      newLeft = clamp(newLeft - step, state.minLeft, state.maxLeft);
    } else {
      return;
    }

    event.preventDefault();
    handle.classList.add("is-returning");
    state.currentLeft = newLeft;
    const progress = renderPosition(newLeft);

    if (progress >= SUCCESS_THRESHOLD) {
      completeVerification();
    }
  }

  // Aguarda o DOM estar pronto antes de inicializar o slider
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
