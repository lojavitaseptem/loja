/**
 * Vita Septem UI Components
 * JavaScript para integração com componentes CSS
 */

const VitaSeptem = {
  /**
   * Inicializa todos os componentes
   */
  init() {
    this.initModals();
    this.initDrawers();
    this.initDropdowns();
    this.initToasts();
    this.initTabs();
    this.initTooltips();
    this.initCollapsibleSidebar();
    this.initHighContrastMode();
    this.initFocusVisible();
    
    console.log('VitaSeptem UI Components initialized');
  },

  /**
   * Inicializa modais
   */
  initModals() {
    // Abrir modal
    document.querySelectorAll('[data-modal-target]').forEach(trigger => {
      trigger.addEventListener('click', (e) => {
        e.preventDefault();
        const modalId = trigger.getAttribute('data-modal-target');
        this.openModal(modalId);
      });
    });

    // Fechar modal com botão de fechar
    document.querySelectorAll('.modal-close').forEach(closeBtn => {
      closeBtn.addEventListener('click', (e) => {
        e.preventDefault();
        const modal = closeBtn.closest('.modal-backdrop');
        this.closeModal(modal);
      });
    });

    // Fechar modal clicando fora
    document.querySelectorAll('.modal-backdrop').forEach(modal => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) {
          this.closeModal(modal);
        }
      });
    });

    // Fechar modal com tecla ESC
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const openModal = document.querySelector('.modal-backdrop.active');
        if (openModal) {
          this.closeModal(openModal);
        }
      }
    });
  },

  /**
   * Abre um modal pelo ID
   * @param {string} modalId - ID do modal a ser aberto
   */
  openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.add('active');
      document.body.style.overflow = 'hidden';
      
      // Foco no primeiro elemento focável dentro do modal
      setTimeout(() => {
        const focusableElement = modal.querySelector('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
        if (focusableElement) {
          focusableElement.focus();
        }
      }, 100);
    }
  },

  /**
   * Fecha um modal
   * @param {Element} modal - Elemento do modal a ser fechado
   */
  closeModal(modal) {
    if (modal) {
      modal.classList.remove('active');
      document.body.style.overflow = '';
    }
  },

  /**
   * Inicializa drawers (gavetas laterais)
   */
  initDrawers() {
    // Abrir drawer
    document.querySelectorAll('[data-drawer-target]').forEach(trigger => {
      trigger.addEventListener('click', (e) => {
        e.preventDefault();
        const drawerId = trigger.getAttribute('data-drawer-target');
        this.openDrawer(drawerId);
      });
    });

    // Fechar drawer com botão de fechar
    document.querySelectorAll('.drawer-close').forEach(closeBtn => {
      closeBtn.addEventListener('click', (e) => {
        e.preventDefault();
        const drawer = closeBtn.closest('.drawer');
        const backdrop = document.querySelector('.drawer-backdrop.active');
        this.closeDrawer(drawer, backdrop);
      });
    });

    // Fechar drawer clicando fora
    document.querySelectorAll('.drawer-backdrop').forEach(backdrop => {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) {
          const drawer = document.querySelector('.drawer.active');
          this.closeDrawer(drawer, backdrop);
        }
      });
    });
  },

  /**
   * Abre um drawer pelo ID
   * @param {string} drawerId - ID do drawer a ser aberto
   */
  openDrawer(drawerId) {
    const drawer = document.getElementById(drawerId);
    const backdrop = document.querySelector('.drawer-backdrop');
    
    if (drawer && backdrop) {
      drawer.classList.add('active');
      backdrop.classList.add('active');
      document.body.style.overflow = 'hidden';
      
      // Foco no primeiro elemento focável dentro do drawer
      setTimeout(() => {
        const focusableElement = drawer.querySelector('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
        if (focusableElement) {
          focusableElement.focus();
        }
      }, 100);
    }
  },

  /**
   * Fecha um drawer
   * @param {Element} drawer - Elemento do drawer a ser fechado
   * @param {Element} backdrop - Elemento do backdrop
   */
  closeDrawer(drawer, backdrop) {
    if (drawer && backdrop) {
      drawer.classList.remove('active');
      backdrop.classList.remove('active');
      document.body.style.overflow = '';
    }
  },

  /**
   * Inicializa dropdowns
   */
  initDropdowns() {
    // Toggle dropdown
    document.querySelectorAll('.dropdown-toggle').forEach(toggle => {
      toggle.addEventListener('click', (e) => {
        e.preventDefault();
        const dropdown = toggle.closest('.dropdown');
        this.toggleDropdown(dropdown);
      });
    });

    // Fechar dropdown ao clicar fora
    document.addEventListener('click', (e) => {
      const dropdowns = document.querySelectorAll('.dropdown.active');
      dropdowns.forEach(dropdown => {
        if (!dropdown.contains(e.target)) {
          dropdown.classList.remove('active');
        }
      });
    });
  },

  /**
   * Alterna o estado de um dropdown
   * @param {Element} dropdown - Elemento do dropdown
   */
  toggleDropdown(dropdown) {
    if (dropdown) {
      // Fecha outros dropdowns abertos
      document.querySelectorAll('.dropdown.active').forEach(activeDropdown => {
        if (activeDropdown !== dropdown) {
          activeDropdown.classList.remove('active');
        }
      });
      
      // Alterna o estado do dropdown atual
      dropdown.classList.toggle('active');
    }
  },

  /**
   * Inicializa toasts (notificações)
   */
  initToasts() {
    // Fechar toast com botão de fechar
    document.querySelectorAll('.toast-close').forEach(closeBtn => {
      closeBtn.addEventListener('click', () => {
        const toast = closeBtn.closest('.toast');
        this.closeToast(toast);
      });
    });

    // Auto-fechar toasts após 5 segundos
    document.querySelectorAll('.toast').forEach(toast => {
      setTimeout(() => {
        this.closeToast(toast);
      }, 5000);
    });
  },

  /**
   * Cria e mostra um novo toast
   * @param {Object} options - Opções do toast
   * @param {string} options.title - Título do toast
   * @param {string} options.message - Mensagem do toast
   * @param {string} options.type - Tipo do toast (success, error, warning, info)
   */
  showToast(options) {
    const { title, message, type = 'info' } = options;
    
    // Criar container de toasts se não existir
    let toastContainer = document.querySelector('.toast-container');
    if (!toastContainer) {
      toastContainer = document.createElement('div');
      toastContainer.className = 'toast-container';
      document.body.appendChild(toastContainer);
    }
    
    // Criar toast
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <div class="toast-content">
        <div class="toast-title">${title}</div>
        <div class="toast-message">${message}</div>
      </div>
      <button class="toast-close">
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
      </button>
    `;
    
    // Adicionar toast ao container
    toastContainer.appendChild(toast);
    
    // Configurar auto-fechamento
    setTimeout(() => {
      this.closeToast(toast);
    }, 5000);
    
    // Configurar botão de fechar
    const closeBtn = toast.querySelector('.toast-close');
    closeBtn.addEventListener('click', () => {
      this.closeToast(toast);
    });
    
    return toast;
  },

  /**
   * Fecha um toast
   * @param {Element} toast - Elemento do toast a ser fechado
   */
  closeToast(toast) {
    if (toast) {
      toast.classList.add('animate-fadeOut');
      setTimeout(() => {
        toast.remove();
      }, 300);
    }
  },

  /**
   * Inicializa tabs
   */
  initTabs() {
    document.querySelectorAll('.tab').forEach(tab => {
      tab.addEventListener('click', () => {
        const tabGroup = tab.closest('.tabs');
        const tabContentId = tab.getAttribute('data-tab-target');
        
        // Desativar todas as tabs e conteúdos
        tabGroup.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
        
        const tabContents = document.querySelectorAll('.tab-content');
        tabContents.forEach(content => content.classList.remove('active'));
        
        // Ativar tab e conteúdo selecionados
        tab.classList.add('active');
        const selectedContent = document.getElementById(tabContentId);
        if (selectedContent) {
          selectedContent.classList.add('active');
        }
      });
    });
  },

  /**
   * Inicializa tooltips
   */
  initTooltips() {
    // Tooltips são implementados via CSS, não é necessário JS adicional
    // Esta função está aqui para consistência e possíveis melhorias futuras
  },

  /**
   * Inicializa sidebar colapsável
   */
  initCollapsibleSidebar() {
    const toggleBtn = document.querySelector('[data-toggle="sidebar"]');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => {
        document.body.classList.toggle('is-collapsed');
        
        // Salvar preferência do usuário
        const isCollapsed = document.body.classList.contains('is-collapsed');
        localStorage.setItem('sidebar-collapsed', isCollapsed);
      });
      
      // Restaurar preferência do usuário
      const isCollapsed = localStorage.getItem('sidebar-collapsed') === 'true';
      if (isCollapsed) {
        document.body.classList.add('is-collapsed');
      }
    }
  },

  /**
   * Inicializa modo de alto contraste
   */
  initHighContrastMode() {
    // Criar botão de alto contraste se não existir
    let contrastToggle = document.querySelector('[data-toggle="high-contrast"]');
    if (!contrastToggle) {
      contrastToggle = document.createElement('button');
      contrastToggle.setAttribute('data-toggle', 'high-contrast');
      contrastToggle.className = 'btn btn-icon';
      contrastToggle.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path></svg>';
      contrastToggle.title = 'Alternar modo de alto contraste';
      
      // Adicionar ao DOM (geralmente na topbar)
      const topbarRight = document.querySelector('.topbar .right');
      if (topbarRight) {
        topbarRight.prepend(contrastToggle);
      }
    }
    
    // Configurar evento de clique
    contrastToggle.addEventListener('click', () => {
      document.body.classList.toggle('high-contrast');
      
      // Salvar preferência do usuário
      const isHighContrast = document.body.classList.contains('high-contrast');
      localStorage.setItem('high-contrast', isHighContrast);
    });
    
    // Restaurar preferência do usuário
    const isHighContrast = localStorage.getItem('high-contrast') === 'true';
    if (isHighContrast) {
      document.body.classList.add('high-contrast');
    }
    
    // Adicionar estilos de alto contraste se não existirem
    if (!document.getElementById('high-contrast-styles')) {
      const style = document.createElement('style');
      style.id = 'high-contrast-styles';
      style.textContent = `
        body.high-contrast {
          --color-primary: #ffdd00 !important;
          --color-primary-light: #ffee55 !important;
          --color-primary-dark: #e6c700 !important;
          --color-text-primary: #ffffff !important;
          --color-text-secondary: #eeeeee !important;
          --color-background: #000000 !important;
          --color-background-light: #222222 !important;
        }
        body.high-contrast a:focus,
        body.high-contrast button:focus,
        body.high-contrast input:focus,
        body.high-contrast select:focus,
        body.high-contrast textarea:focus {
          outline: 3px solid #ffdd00 !important;
          outline-offset: 2px !important;
        }
        body.high-contrast .btn {
          border: 2px solid currentColor !important;
        }
      `;
      document.head.appendChild(style);
    }
  },

  /**
   * Inicializa foco visível para acessibilidade
   */
  initFocusVisible() {
    // Adicionar classe para indicar uso de teclado
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        document.body.classList.add('keyboard-navigation');
      }
    });
    
    // Remover classe ao usar mouse
    document.addEventListener('mousedown', () => {
      document.body.classList.remove('keyboard-navigation');
    });
    
    // Adicionar estilos para foco visível se não existirem
    if (!document.getElementById('focus-visible-styles')) {
      const style = document.createElement('style');
      style.id = 'focus-visible-styles';
      style.textContent = `
        body:not(.keyboard-navigation) :focus:not(:focus-visible) {
          outline: none !important;
          box-shadow: none !important;
        }
        body.keyboard-navigation a:focus,
        body.keyboard-navigation button:focus,
        body.keyboard-navigation input:focus,
        body.keyboard-navigation select:focus,
        body.keyboard-navigation textarea:focus,
        body.keyboard-navigation [tabindex]:focus {
          outline: 3px solid var(--color-primary) !important;
          outline-offset: 2px !important;
          box-shadow: none !important;
        }
      `;
      document.head.appendChild(style);
    }
  }
};

// Inicializar quando o DOM estiver pronto
document.addEventListener('DOMContentLoaded', () => {
  VitaSeptem.init();
});

// Exportar para uso global
window.VitaSeptem = VitaSeptem;