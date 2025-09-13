/**
 * Client-side JavaScript - Sistema de e-commerce VitaSeptem
 * Lado do cliente (loja)
 * 
 * Inclui:
 * - Autenticação (login/logout/registro)
 * - Navbar responsiva e menu mobile
 * - Carrinho de compras
 * - Checkout com Stripe
 * - Produtos e coleções
 * - Lista de desejos/favoritos
 * - Blog
 * - Perfil do usuário
 * - Sistema de feedback com toasts
 */

import { 
    supabase, 
    getStripe,
    formatCurrency,
    showSuccessToast,
    showErrorToast,
    showInfoToast,
    showConfirmModal,
    storage,
    debounce,
    generateId,
    isValidEmail,
    fetchAddressByCEP
} from './utils.js';

// ==================== CLASSE PRINCIPAL ====================

class VitaSeptemClient {
    constructor() {
        this.currentUser = null;
        this.cart = [];
        this.wishlist = [];
        this.isLoading = false;
        
        this.init();
    }

    /**
     * Inicializar sistema
     */
    async init() {
        await this.initAuth();
        this.initNavbar();
        this.initCart();
        this.initWishlist();
        this.initProducts();
        this.initBlog();
        this.initProfile();
        this.initEventListeners();
        
        console.log('VitaSeptem Client inicializado');
    }

    // ==================== AUTENTICAÇÃO ====================

    /**
     * Inicializar sistema de autenticação
     */
    async initAuth() {
        try {
            // Verificar se há usuário logado
            const { data: { user } } = await supabase.auth.getUser();
            
            if (user) {
                this.currentUser = user;
                await this.syncUserData();
                this.updateAuthUI();
            }

            // Escutar mudanças no estado de autenticação
            supabase.auth.onAuthStateChange((event, session) => {
                if (event === 'SIGNED_IN') {
                    this.currentUser = session.user;
                    this.syncUserData();
                    this.updateAuthUI();
                    showSuccessToast('Login realizado com sucesso!');
                } else if (event === 'SIGNED_OUT') {
                    this.currentUser = null;
                    this.clearUserData();
                    this.updateAuthUI();
                    showInfoToast('Logout realizado com sucesso!');
                }
            });

        } catch (error) {
            console.error('Erro na inicialização da auth:', error);
        }
    }

    /**
     * Realizar login
     * @param {string} email - Email do usuário
     * @param {string} password - Senha do usuário
     */
    async login(email, password) {
        if (this.isLoading) return;
        
        try {
            this.isLoading = true;
            this.updateLoadingUI('login', true);

            const { data, error } = await supabase.auth.signInWithPassword({
                email,
                password
            });

            if (error) throw error;

            // Login bem-sucedido será tratado pelo listener onAuthStateChange

        } catch (error) {
            console.error('Erro no login:', error);
            showErrorToast('Erro no login: ' + error.message);
        } finally {
            this.isLoading = false;
            this.updateLoadingUI('login', false);
        }
    }

    /**
     * Realizar registro
     * @param {Object} userData - Dados do usuário (email, password, name, phone)
     */
    async register(userData) {
        if (this.isLoading) return;

        try {
            this.isLoading = true;
            this.updateLoadingUI('register', true);

            const { data, error } = await supabase.auth.signUp({
                email: userData.email,
                password: userData.password,
                options: {
                    data: {
                        name: userData.name,
                        phone: userData.phone
                    }
                }
            });

            if (error) throw error;

            showSuccessToast('Conta criada com sucesso! Verifique seu email.');
            
        } catch (error) {
            console.error('Erro no registro:', error);
            showErrorToast('Erro no registro: ' + error.message);
        } finally {
            this.isLoading = false;
            this.updateLoadingUI('register', false);
        }
    }

    /**
     * Realizar logout
     */
    async logout() {
        try {
            const { error } = await supabase.auth.signOut();
            if (error) throw error;
            
        } catch (error) {
            console.error('Erro no logout:', error);
            showErrorToast('Erro ao fazer logout');
        }
    }

    /**
     * Sincronizar dados do usuário com o servidor
     */
    async syncUserData() {
        if (!this.currentUser) return;

        try {
            // Sincronizar carrinho
            const localCart = storage.get('cart', []);
            if (localCart.length > 0) {
                await this.syncCartToServer(localCart);
            }

            // Sincronizar wishlist
            const localWishlist = storage.get('wishlist', []);
            if (localWishlist.length > 0) {
                await this.syncWishlistToServer(localWishlist);
            }

            // Carregar dados do servidor
            await Promise.all([
                this.loadCartFromServer(),
                this.loadWishlistFromServer()
            ]);

        } catch (error) {
            console.error('Erro ao sincronizar dados:', error);
        }
    }

    /**
     * Limpar dados do usuário ao fazer logout
     */
    clearUserData() {
        this.cart = [];
        this.wishlist = [];
        storage.remove('cart');
        storage.remove('wishlist');
        this.updateCartUI();
        this.updateWishlistUI();
    }

    /**
     * Atualizar interface de autenticação
     */
    updateAuthUI() {
        const authButtons = document.querySelectorAll('[data-auth]');
        const userMenus = document.querySelectorAll('[data-user-menu]');
        const loginForms = document.querySelectorAll('[data-login-form]');

        if (this.currentUser) {
            // Usuário logado
            authButtons.forEach(btn => btn.style.display = 'none');
            userMenus.forEach(menu => {
                menu.style.display = 'block';
                const userName = menu.querySelector('[data-user-name]');
                if (userName) {
                    userName.textContent = this.currentUser.user_metadata?.name || 
                                         this.currentUser.email.split('@')[0];
                }
            });
            loginForms.forEach(form => form.style.display = 'none');
        } else {
            // Usuário não logado
            authButtons.forEach(btn => btn.style.display = 'block');
            userMenus.forEach(menu => menu.style.display = 'none');
            loginForms.forEach(form => form.style.display = 'block');
        }
    }

    // ==================== NAVBAR ====================

    /**
     * Inicializar navbar responsiva
     */
    initNavbar() {
        const navbar = document.querySelector('[data-navbar]');
        if (!navbar) return;

        // Menu mobile toggle
        const mobileToggle = navbar.querySelector('[data-mobile-toggle]');
        const mobileMenu = navbar.querySelector('[data-mobile-menu]');

        if (mobileToggle && mobileMenu) {
            mobileToggle.addEventListener('click', () => {
                const isOpen = mobileMenu.classList.toggle('active');
                mobileToggle.classList.toggle('active', isOpen);
                document.body.classList.toggle('menu-open', isOpen);
            });

            // Fechar menu ao clicar em link
            mobileMenu.addEventListener('click', (e) => {
                if (e.target.tagName === 'A') {
                    mobileMenu.classList.remove('active');
                    mobileToggle.classList.remove('active');
                    document.body.classList.remove('menu-open');
                }
            });
        }

        // Search functionality
        const searchInput = navbar.querySelector('[data-search-input]');
        const searchForm = navbar.querySelector('[data-search-form]');

        if (searchForm) {
            searchForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const query = searchInput.value.trim();
                if (query) {
                    this.searchProducts(query);
                }
            });
        }

        // Scroll behavior
        let lastScrollY = window.scrollY;
        let ticking = false;

        const updateNavbar = () => {
            const currentScrollY = window.scrollY;
            
            if (currentScrollY > 100) {
                navbar.classList.add('scrolled');
            } else {
                navbar.classList.remove('scrolled');
            }

            if (currentScrollY > lastScrollY && currentScrollY > 200) {
                navbar.classList.add('hidden');
            } else {
                navbar.classList.remove('hidden');
            }

            lastScrollY = currentScrollY;
            ticking = false;
        };

        const requestTick = () => {
            if (!ticking) {
                requestAnimationFrame(updateNavbar);
                ticking = true;
            }
        };

        window.addEventListener('scroll', requestTick);
    }

    // ==================== CARRINHO DE COMPRAS ====================

    /**
     * Inicializar carrinho de compras
     */
    initCart() {
        // Carregar carrinho do localStorage
        this.cart = storage.get('cart', []);
        this.updateCartUI();

        // Event listeners para carrinho
        document.addEventListener('click', (e) => {
            const addToCartBtn = e.target.closest('[data-add-to-cart]');
            if (addToCartBtn) {
                e.preventDefault();
                const productId = addToCartBtn.dataset.productId;
                const quantity = parseInt(addToCartBtn.dataset.quantity || '1');
                this.addToCart(productId, quantity);
            }

            const removeFromCartBtn = e.target.closest('[data-remove-from-cart]');
            if (removeFromCartBtn) {
                e.preventDefault();
                const productId = removeFromCartBtn.dataset.productId;
                this.removeFromCart(productId);
            }

            const updateQuantityBtn = e.target.closest('[data-update-quantity]');
            if (updateQuantityBtn) {
                e.preventDefault();
                const productId = updateQuantityBtn.dataset.productId;
                const action = updateQuantityBtn.dataset.action; // 'increase' ou 'decrease'
                this.updateCartQuantity(productId, action);
            }
        });
    }

    /**
     * Adicionar produto ao carrinho
     * @param {string} productId - ID do produto
     * @param {number} quantity - Quantidade
     */
    async addToCart(productId, quantity = 1) {
        try {
            // Buscar dados do produto
            const { data: product, error } = await supabase
                .from('products')
                .select('*')
                .eq('id', productId)
                .single();

            if (error) throw error;

            if (!product) {
                showErrorToast('Produto não encontrado');
                return;
            }

            // Verificar se produto já está no carrinho
            const existingItemIndex = this.cart.findIndex(item => item.id === productId);

            if (existingItemIndex > -1) {
                // Atualizar quantidade
                this.cart[existingItemIndex].quantity += quantity;
            } else {
                // Adicionar novo item
                this.cart.push({
                    id: product.id,
                    name: product.name,
                    price: product.price,
                    image: product.image_url,
                    quantity: quantity,
                    slug: product.slug
                });
            }

            this.saveCart();
            this.updateCartUI();
            showSuccessToast(`${product.name} adicionado ao carrinho!`);

            // Sincronizar com servidor se logado
            if (this.currentUser) {
                await this.syncCartToServer(this.cart);
            }

        } catch (error) {
            console.error('Erro ao adicionar ao carrinho:', error);
            showErrorToast('Erro ao adicionar produto ao carrinho');
        }
    }

    /**
     * Remover produto do carrinho
     * @param {string} productId - ID do produto
     */
    async removeFromCart(productId) {
        const confirmed = await showConfirmModal(
            'Remover produto',
            'Tem certeza que deseja remover este produto do carrinho?',
            'Remover'
        );

        if (!confirmed) return;

        this.cart = this.cart.filter(item => item.id !== productId);
        this.saveCart();
        this.updateCartUI();
        showInfoToast('Produto removido do carrinho');

        // Sincronizar com servidor se logado
        if (this.currentUser) {
            await this.syncCartToServer(this.cart);
        }
    }

    /**
     * Atualizar quantidade do produto no carrinho
     * @param {string} productId - ID do produto
     * @param {string} action - 'increase' ou 'decrease'
     */
    async updateCartQuantity(productId, action) {
        const itemIndex = this.cart.findIndex(item => item.id === productId);
        if (itemIndex === -1) return;

        const item = this.cart[itemIndex];

        if (action === 'increase') {
            item.quantity += 1;
        } else if (action === 'decrease') {
            item.quantity -= 1;
            
            if (item.quantity <= 0) {
                this.cart.splice(itemIndex, 1);
            }
        }

        this.saveCart();
        this.updateCartUI();

        // Sincronizar com servidor se logado
        if (this.currentUser) {
            await this.syncCartToServer(this.cart);
        }
    }

    /**
     * Salvar carrinho no localStorage
     */
    saveCart() {
        storage.set('cart', this.cart);
    }

    /**
     * Atualizar interface do carrinho
     */
    updateCartUI() {
        // Atualizar contador do carrinho
        const cartCounters = document.querySelectorAll('[data-cart-count]');
        const totalItems = this.cart.reduce((sum, item) => sum + item.quantity, 0);
        
        cartCounters.forEach(counter => {
            counter.textContent = totalItems;
            counter.style.display = totalItems > 0 ? 'block' : 'none';
        });

        // Atualizar dropdown do carrinho
        const cartDropdowns = document.querySelectorAll('[data-cart-dropdown]');
        cartDropdowns.forEach(dropdown => this.renderCartDropdown(dropdown));

        // Atualizar página do carrinho
        const cartPage = document.querySelector('[data-cart-page]');
        if (cartPage) this.renderCartPage(cartPage);
    }

    /**
     * Renderizar dropdown do carrinho
     * @param {HTMLElement} dropdown - Elemento dropdown
     */
    renderCartDropdown(dropdown) {
        const itemsContainer = dropdown.querySelector('[data-cart-items]');
        const totalElement = dropdown.querySelector('[data-cart-total]');
        const emptyState = dropdown.querySelector('[data-cart-empty]');

        if (!itemsContainer) return;

        if (this.cart.length === 0) {
            itemsContainer.innerHTML = '';
            if (emptyState) emptyState.style.display = 'block';
            if (totalElement) totalElement.textContent = formatCurrency(0);
            return;
        }

        if (emptyState) emptyState.style.display = 'none';

        // Calcular total
        const total = this.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);

        // Renderizar itens
        itemsContainer.innerHTML = this.cart.map(item => `
            <div class="cart-item" data-product-id="${item.id}">
                <div class="cart-item-image">
                    <img src="${item.image || '/assets/img/placeholder.jpg'}" alt="${item.name}">
                </div>
                <div class="cart-item-details">
                    <h4>${item.name}</h4>
                    <div class="cart-item-quantity">
                        <button type="button" data-update-quantity data-product-id="${item.id}" data-action="decrease">-</button>
                        <span>${item.quantity}</span>
                        <button type="button" data-update-quantity data-product-id="${item.id}" data-action="increase">+</button>
                    </div>
                    <div class="cart-item-price">${formatCurrency(item.price * item.quantity)}</div>
                </div>
                <button type="button" class="cart-item-remove" data-remove-from-cart data-product-id="${item.id}">
                    ×
                </button>
            </div>
        `).join('');

        if (totalElement) {
            totalElement.textContent = formatCurrency(total);
        }
    }

    /**
     * Renderizar página completa do carrinho
     * @param {HTMLElement} page - Elemento da página
     */
    renderCartPage(page) {
        const itemsContainer = page.querySelector('[data-cart-items]');
        const totalElement = page.querySelector('[data-cart-total]');
        const subtotalElement = page.querySelector('[data-cart-subtotal]');
        const emptyState = page.querySelector('[data-cart-empty]');

        if (!itemsContainer) return;

        if (this.cart.length === 0) {
            itemsContainer.innerHTML = '';
            if (emptyState) emptyState.style.display = 'block';
            return;
        }

        if (emptyState) emptyState.style.display = 'none';

        const subtotal = this.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
        const shipping = 0; // Calcular frete se necessário
        const total = subtotal + shipping;

        itemsContainer.innerHTML = this.cart.map(item => `
            <tr class="cart-item" data-product-id="${item.id}">
                <td class="cart-item-product">
                    <img src="${item.image || '/assets/img/placeholder.jpg'}" alt="${item.name}">
                    <div>
                        <h4>${item.name}</h4>
                        <p class="price">${formatCurrency(item.price)}</p>
                    </div>
                </td>
                <td class="cart-item-quantity">
                    <div class="quantity-controls">
                        <button type="button" data-update-quantity data-product-id="${item.id}" data-action="decrease">-</button>
                        <input type="number" value="${item.quantity}" min="1" data-product-id="${item.id}">
                        <button type="button" data-update-quantity data-product-id="${item.id}" data-action="increase">+</button>
                    </div>
                </td>
                <td class="cart-item-total">
                    ${formatCurrency(item.price * item.quantity)}
                </td>
                <td class="cart-item-actions">
                    <button type="button" class="btn-remove" data-remove-from-cart data-product-id="${item.id}">
                        Remover
                    </button>
                </td>
            </tr>
        `).join('');

        if (subtotalElement) subtotalElement.textContent = formatCurrency(subtotal);
        if (totalElement) totalElement.textContent = formatCurrency(total);
    }

    /**
     * Sincronizar carrinho com servidor
     * @param {Array} cart - Itens do carrinho
     */
    async syncCartToServer(cart) {
        if (!this.currentUser) return;

        try {
            const { error } = await supabase
                .from('user_carts')
                .upsert({
                    user_id: this.currentUser.id,
                    cart_data: cart,
                    updated_at: new Date().toISOString()
                });

            if (error) throw error;

        } catch (error) {
            console.error('Erro ao sincronizar carrinho:', error);
        }
    }

    /**
     * Carregar carrinho do servidor
     */
    async loadCartFromServer() {
        if (!this.currentUser) return;

        try {
            const { data, error } = await supabase
                .from('user_carts')
                .select('cart_data')
                .eq('user_id', this.currentUser.id)
                .single();

            if (error && error.code !== 'PGRST116') throw error;

            if (data && data.cart_data) {
                this.cart = data.cart_data;
                this.saveCart();
                this.updateCartUI();
            }

        } catch (error) {
            console.error('Erro ao carregar carrinho:', error);
        }
    }

    // ==================== CHECKOUT COM STRIPE ====================

    /**
     * Iniciar processo de checkout
     */
    async startCheckout() {
        if (this.cart.length === 0) {
            showErrorToast('Carrinho vazio!');
            return;
        }

        if (!this.currentUser) {
            showInfoToast('Faça login para finalizar a compra');
            // Redirecionar para login
            return;
        }

        try {
            this.isLoading = true;
            this.updateLoadingUI('checkout', true);

            const stripe = await getStripe();

            // Criar sessão de checkout no servidor
            const { data, error } = await supabase.functions.invoke('create-checkout-session', {
                body: {
                    items: this.cart,
                    customer_email: this.currentUser.email,
                    success_url: `${window.location.origin}/checkout/success`,
                    cancel_url: `${window.location.origin}/cart`
                }
            });

            if (error) throw error;

            // Redirecionar para Stripe Checkout
            const { error: stripeError } = await stripe.redirectToCheckout({
                sessionId: data.sessionId
            });

            if (stripeError) throw stripeError;

        } catch (error) {
            console.error('Erro no checkout:', error);
            showErrorToast('Erro ao processar pagamento: ' + error.message);
        } finally {
            this.isLoading = false;
            this.updateLoadingUI('checkout', false);
        }
    }

    /**
     * Processar sucesso do checkout
     * @param {string} sessionId - ID da sessão do Stripe
     */
    async handleCheckoutSuccess(sessionId) {
        try {
            // Verificar sessão e criar pedido
            const { data, error } = await supabase.functions.invoke('handle-checkout-success', {
                body: { sessionId }
            });

            if (error) throw error;

            // Limpar carrinho
            this.cart = [];
            this.saveCart();
            this.updateCartUI();

            showSuccessToast('Pedido confirmado com sucesso!');

        } catch (error) {
            console.error('Erro ao processar sucesso:', error);
            showErrorToast('Erro ao confirmar pedido');
        }
    }

    // ==================== PRODUTOS E COLEÇÕES ====================

    /**
     * Inicializar funcionalidades de produtos
     */
    initProducts() {
        // Filtros e busca
        this.initProductFilters();
        
        // Lazy loading de imagens
        this.initLazyLoading();

        // Quick view
        this.initQuickView();
    }

    /**
     * Buscar produtos
     * @param {Object} filters - Filtros de busca
     */
    async searchProducts(query, filters = {}) {
        try {
            let queryBuilder = supabase
                .from('products')
                .select('*')
                .eq('status', 'active');

            // Aplicar busca por texto
            if (query) {
                queryBuilder = queryBuilder.or(
                    `name.ilike.%${query}%,description.ilike.%${query}%`
                );
            }

            // Aplicar filtros
            if (filters.category) {
                queryBuilder = queryBuilder.eq('category', filters.category);
            }

            if (filters.minPrice) {
                queryBuilder = queryBuilder.gte('price', filters.minPrice);
            }

            if (filters.maxPrice) {
                queryBuilder = queryBuilder.lte('price', filters.maxPrice);
            }

            // Ordenação
            const orderBy = filters.orderBy || 'created_at';
            const ascending = filters.ascending !== false;
            queryBuilder = queryBuilder.order(orderBy, { ascending });

            // Paginação
            const page = filters.page || 1;
            const limit = filters.limit || 12;
            const offset = (page - 1) * limit;
            
            queryBuilder = queryBuilder.range(offset, offset + limit - 1);

            const { data: products, error } = await queryBuilder;

            if (error) throw error;

            this.renderProducts(products);
            
            return products;

        } catch (error) {
            console.error('Erro na busca de produtos:', error);
            showErrorToast('Erro ao buscar produtos');
            return [];
        }
    }

    /**
     * Renderizar produtos na página
     * @param {Array} products - Lista de produtos
     */
    renderProducts(products) {
        const container = document.querySelector('[data-products-grid]');
        if (!container) return;

        if (products.length === 0) {
            container.innerHTML = `
                <div class="no-products">
                    <h3>Nenhum produto encontrado</h3>
                    <p>Tente alterar os filtros ou fazer uma nova busca.</p>
                </div>
            `;
            return;
        }

        container.innerHTML = products.map(product => `
            <div class="product-card" data-product-id="${product.id}">
                <div class="product-image">
                    <img src="${product.image_url || '/assets/img/placeholder.jpg'}" 
                         alt="${product.name}" 
                         data-lazy>
                    <div class="product-actions">
                        <button type="button" 
                                class="btn-wishlist" 
                                data-add-to-wishlist 
                                data-product-id="${product.id}"
                                title="Adicionar aos favoritos">
                            ♡
                        </button>
                        <button type="button" 
                                class="btn-quick-view" 
                                data-quick-view 
                                data-product-id="${product.id}"
                                title="Visualização rápida">
                            👁
                        </button>
                    </div>
                    ${product.discount > 0 ? `<span class="product-badge">-${product.discount}%</span>` : ''}
                </div>
                <div class="product-info">
                    <h3 class="product-name">
                        <a href="/produto/${product.slug}">${product.name}</a>
                    </h3>
                    <div class="product-price">
                        ${product.discount > 0 ? 
                            `<span class="price-original">${formatCurrency(product.price)}</span>
                             <span class="price-discount">${formatCurrency(product.price * (1 - product.discount/100))}</span>` :
                            `<span class="price">${formatCurrency(product.price)}</span>`
                        }
                    </div>
                    <button type="button" 
                            class="btn-add-to-cart" 
                            data-add-to-cart 
                            data-product-id="${product.id}">
                        Adicionar ao carrinho
                    </button>
                </div>
            </div>
        `).join('');
    }

    /**
     * Inicializar filtros de produtos
     */
    initProductFilters() {
        const filterForm = document.querySelector('[data-filter-form]');
        if (!filterForm) return;

        const debouncedFilter = debounce(() => {
            this.applyProductFilters();
        }, 300);

        // Event listeners para filtros
        filterForm.addEventListener('change', debouncedFilter);
        filterForm.addEventListener('input', debouncedFilter);

        // Reset de filtros
        const resetBtn = filterForm.querySelector('[data-filter-reset]');
        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                filterForm.reset();
                this.applyProductFilters();
            });
        }
    }

    /**
     * Aplicar filtros de produtos
     */
    async applyProductFilters() {
        const filterForm = document.querySelector('[data-filter-form]');
        if (!filterForm) return;

        const formData = new FormData(filterForm);
        const filters = {
            category: formData.get('category'),
            minPrice: formData.get('minPrice'),
            maxPrice: formData.get('maxPrice'),
            orderBy: formData.get('orderBy') || 'created_at',
            ascending: formData.get('orderDirection') !== 'desc'
        };

        // Remover valores vazios
        Object.keys(filters).forEach(key => {
            if (!filters[key] && filters[key] !== false) {
                delete filters[key];
            }
        });

        const searchQuery = filterForm.querySelector('[data-search-input]')?.value || '';

        await this.searchProducts(searchQuery, filters);
    }

    /**
     * Inicializar lazy loading de imagens
     */
    initLazyLoading() {
        if ('IntersectionObserver' in window) {
            const imageObserver = new IntersectionObserver((entries, observer) => {
                entries.forEach(entry => {
                    if (entry.isIntersecting) {
                        const img = entry.target;
                        img.src = img.dataset.src || img.src;
                        img.classList.remove('lazy');
                        observer.unobserve(img);
                    }
                });
            });

            document.querySelectorAll('img[data-lazy]').forEach(img => {
                imageObserver.observe(img);
            });
        }
    }

    /**
     * Inicializar visualização rápida de produtos
     */
    initQuickView() {
        document.addEventListener('click', (e) => {
            const quickViewBtn = e.target.closest('[data-quick-view]');
            if (quickViewBtn) {
                e.preventDefault();
                const productId = quickViewBtn.dataset.productId;
                this.showQuickView(productId);
            }
        });
    }

    /**
     * Mostrar modal de visualização rápida
     * @param {string} productId - ID do produto
     */
    async showQuickView(productId) {
        try {
            // Buscar dados do produto
            const { data: product, error } = await supabase
                .from('products')
                .select('*')
                .eq('id', productId)
                .single();

            if (error) throw error;

            // Criar modal
            const modal = document.createElement('div');
            modal.className = 'quick-view-modal';
            modal.innerHTML = `
                <div class="modal-overlay">
                    <div class="modal-content">
                        <button class="modal-close">×</button>
                        <div class="product-quick-view">
                            <div class="product-images">
                                <img src="${product.image_url || '/assets/img/placeholder.jpg'}" alt="${product.name}">
                            </div>
                            <div class="product-details">
                                <h2>${product.name}</h2>
                                <div class="product-price">
                                    ${product.discount > 0 ? 
                                        `<span class="price-original">${formatCurrency(product.price)}</span>
                                         <span class="price-discount">${formatCurrency(product.price * (1 - product.discount/100))}</span>` :
                                        `<span class="price">${formatCurrency(product.price)}</span>`
                                    }
                                </div>
                                <div class="product-description">
                                    <p>${product.description || ''}</p>
                                </div>
                                <div class="product-actions">
                                    <button type="button" 
                                            class="btn-add-to-cart" 
                                            data-add-to-cart 
                                            data-product-id="${product.id}">
                                        Adicionar ao carrinho
                                    </button>
                                    <button type="button" 
                                            class="btn-add-to-wishlist" 
                                            data-add-to-wishlist 
                                            data-product-id="${product.id}">
                                        ♡ Favoritar
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            `;

            document.body.appendChild(modal);

            // Event listeners
            modal.querySelector('.modal-close').addEventListener('click', () => {
                modal.remove();
            });

            modal.querySelector('.modal-overlay').addEventListener('click', (e) => {
                if (e.target === modal.querySelector('.modal-overlay')) {
                    modal.remove();
                }
            });

        } catch (error) {
            console.error('Erro ao mostrar quick view:', error);
            showErrorToast('Erro ao carregar produto');
        }
    }

    // ==================== LISTA DE DESEJOS ====================

    /**
     * Inicializar lista de desejos
     */
    initWishlist() {
        this.wishlist = storage.get('wishlist', []);
        this.updateWishlistUI();

        // Event listeners
        document.addEventListener('click', (e) => {
            const addToWishlistBtn = e.target.closest('[data-add-to-wishlist]');
            if (addToWishlistBtn) {
                e.preventDefault();
                const productId = addToWishlistBtn.dataset.productId;
                this.toggleWishlist(productId);
            }
        });
    }

    /**
     * Adicionar/remover produto da lista de desejos
     * @param {string} productId - ID do produto
     */
    async toggleWishlist(productId) {
        try {
            const isInWishlist = this.wishlist.some(item => item.id === productId);

            if (isInWishlist) {
                this.wishlist = this.wishlist.filter(item => item.id !== productId);
                showInfoToast('Produto removido dos favoritos');
            } else {
                // Buscar dados do produto
                const { data: product, error } = await supabase
                    .from('products')
                    .select('*')
                    .eq('id', productId)
                    .single();

                if (error) throw error;

                this.wishlist.push({
                    id: product.id,
                    name: product.name,
                    price: product.price,
                    image: product.image_url,
                    slug: product.slug
                });

                showSuccessToast('Produto adicionado aos favoritos!');
            }

            this.saveWishlist();
            this.updateWishlistUI();

            // Sincronizar com servidor se logado
            if (this.currentUser) {
                await this.syncWishlistToServer(this.wishlist);
            }

        } catch (error) {
            console.error('Erro ao gerenciar wishlist:', error);
            showErrorToast('Erro ao gerenciar favoritos');
        }
    }

    /**
     * Salvar wishlist no localStorage
     */
    saveWishlist() {
        storage.set('wishlist', this.wishlist);
    }

    /**
     * Atualizar interface da wishlist
     */
    updateWishlistUI() {
        // Atualizar contadores
        const wishlistCounters = document.querySelectorAll('[data-wishlist-count]');
        wishlistCounters.forEach(counter => {
            counter.textContent = this.wishlist.length;
            counter.style.display = this.wishlist.length > 0 ? 'block' : 'none';
        });

        // Atualizar botões de favorito
        document.querySelectorAll('[data-add-to-wishlist]').forEach(btn => {
            const productId = btn.dataset.productId;
            const isInWishlist = this.wishlist.some(item => item.id === productId);
            btn.classList.toggle('active', isInWishlist);
            btn.innerHTML = isInWishlist ? '❤' : '♡';
        });

        // Atualizar página da wishlist
        const wishlistPage = document.querySelector('[data-wishlist-page]');
        if (wishlistPage) this.renderWishlistPage(wishlistPage);
    }

    /**
     * Renderizar página da wishlist
     * @param {HTMLElement} page - Elemento da página
     */
    renderWishlistPage(page) {
        const itemsContainer = page.querySelector('[data-wishlist-items]');
        const emptyState = page.querySelector('[data-wishlist-empty]');

        if (!itemsContainer) return;

        if (this.wishlist.length === 0) {
            itemsContainer.innerHTML = '';
            if (emptyState) emptyState.style.display = 'block';
            return;
        }

        if (emptyState) emptyState.style.display = 'none';

        itemsContainer.innerHTML = this.wishlist.map(item => `
            <div class="wishlist-item" data-product-id="${item.id}">
                <div class="item-image">
                    <img src="${item.image || '/assets/img/placeholder.jpg'}" alt="${item.name}">
                </div>
                <div class="item-details">
                    <h3><a href="/produto/${item.slug}">${item.name}</a></h3>
                    <div class="item-price">${formatCurrency(item.price)}</div>
                    <div class="item-actions">
                        <button type="button" 
                                class="btn-add-to-cart" 
                                data-add-to-cart 
                                data-product-id="${item.id}">
                            Adicionar ao carrinho
                        </button>
                        <button type="button" 
                                class="btn-remove" 
                                data-add-to-wishlist 
                                data-product-id="${item.id}">
                            Remover
                        </button>
                    </div>
                </div>
            </div>
        `).join('');
    }

    /**
     * Sincronizar wishlist com servidor
     * @param {Array} wishlist - Itens da wishlist
     */
    async syncWishlistToServer(wishlist) {
        if (!this.currentUser) return;

        try {
            const { error } = await supabase
                .from('user_wishlists')
                .upsert({
                    user_id: this.currentUser.id,
                    wishlist_data: wishlist,
                    updated_at: new Date().toISOString()
                });

            if (error) throw error;

        } catch (error) {
            console.error('Erro ao sincronizar wishlist:', error);
        }
    }

    /**
     * Carregar wishlist do servidor
     */
    async loadWishlistFromServer() {
        if (!this.currentUser) return;

        try {
            const { data, error } = await supabase
                .from('user_wishlists')
                .select('wishlist_data')
                .eq('user_id', this.currentUser.id)
                .single();

            if (error && error.code !== 'PGRST116') throw error;

            if (data && data.wishlist_data) {
                this.wishlist = data.wishlist_data;
                this.saveWishlist();
                this.updateWishlistUI();
            }

        } catch (error) {
            console.error('Erro ao carregar wishlist:', error);
        }
    }

    // ==================== BLOG ====================

    /**
     * Inicializar funcionalidades do blog
     */
    initBlog() {
        this.loadBlogPosts();
        this.initBlogSearch();
    }

    /**
     * Carregar posts do blog
     * @param {Object} filters - Filtros de busca
     */
    async loadBlogPosts(filters = {}) {
        try {
            let queryBuilder = supabase
                .from('blog_posts')
                .select('*')
                .eq('status', 'published');

            // Aplicar filtros
            if (filters.category) {
                queryBuilder = queryBuilder.eq('category', filters.category);
            }

            if (filters.query) {
                queryBuilder = queryBuilder.or(
                    `title.ilike.%${filters.query}%,content.ilike.%${filters.query}%`
                );
            }

            // Ordenação
            queryBuilder = queryBuilder.order('published_at', { ascending: false });

            // Paginação
            const page = filters.page || 1;
            const limit = filters.limit || 6;
            const offset = (page - 1) * limit;
            
            queryBuilder = queryBuilder.range(offset, offset + limit - 1);

            const { data: posts, error } = await queryBuilder;

            if (error) throw error;

            this.renderBlogPosts(posts);

        } catch (error) {
            console.error('Erro ao carregar posts:', error);
        }
    }

    /**
     * Renderizar posts do blog
     * @param {Array} posts - Lista de posts
     */
    renderBlogPosts(posts) {
        const container = document.querySelector('[data-blog-posts]');
        if (!container) return;

        if (posts.length === 0) {
            container.innerHTML = `
                <div class="no-posts">
                    <h3>Nenhum post encontrado</h3>
                </div>
            `;
            return;
        }

        container.innerHTML = posts.map(post => `
            <article class="blog-post-card">
                <div class="post-image">
                    <img src="${post.featured_image || '/assets/img/blog-placeholder.jpg'}" 
                         alt="${post.title}" 
                         data-lazy>
                </div>
                <div class="post-content">
                    <div class="post-meta">
                        <span class="post-date">${formatDate(post.published_at)}</span>
                        <span class="post-category">${post.category}</span>
                    </div>
                    <h2 class="post-title">
                        <a href="/blog/${post.slug}">${post.title}</a>
                    </h2>
                    <p class="post-excerpt">${post.excerpt}</p>
                    <a href="/blog/${post.slug}" class="read-more">Ler mais →</a>
                </div>
            </article>
        `).join('');
    }

    /**
     * Inicializar busca do blog
     */
    initBlogSearch() {
        const searchForm = document.querySelector('[data-blog-search]');
        if (!searchForm) return;

        const debouncedSearch = debounce(() => {
            const formData = new FormData(searchForm);
            const filters = {
                query: formData.get('query'),
                category: formData.get('category')
            };

            this.loadBlogPosts(filters);
        }, 300);

        searchForm.addEventListener('input', debouncedSearch);
        searchForm.addEventListener('change', debouncedSearch);
    }

    // ==================== PERFIL DO USUÁRIO ====================

    /**
     * Inicializar funcionalidades do perfil
     */
    initProfile() {
        this.initProfileTabs();
        this.initProfileForms();
        this.loadUserOrders();
    }

    /**
     * Inicializar tabs do perfil
     */
    initProfileTabs() {
        const profileTabs = document.querySelectorAll('[data-profile-tab]');
        const profilePanels = document.querySelectorAll('[data-profile-panel]');

        profileTabs.forEach(tab => {
            tab.addEventListener('click', (e) => {
                e.preventDefault();
                const target = tab.dataset.profileTab;

                // Atualizar tabs
                profileTabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');

                // Atualizar panels
                profilePanels.forEach(panel => {
                    panel.style.display = panel.dataset.profilePanel === target ? 'block' : 'none';
                });
            });
        });
    }

    /**
     * Inicializar formulários do perfil
     */
    initProfileForms() {
        const profileForm = document.querySelector('[data-profile-form]');
        if (profileForm) {
            profileForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.updateProfile(profileForm);
            });
        }

        const passwordForm = document.querySelector('[data-password-form]');
        if (passwordForm) {
            passwordForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.updatePassword(passwordForm);
            });
        }

        const addressForm = document.querySelector('[data-address-form]');
        if (addressForm) {
            addressForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.updateAddress(addressForm);
            });

            // CEP lookup
            const cepInput = addressForm.querySelector('[data-cep-input]');
            if (cepInput) {
                cepInput.addEventListener('blur', async () => {
                    const cep = cepInput.value.replace(/\D/g, '');
                    if (cep.length === 8) {
                        await this.lookupCEP(cep, addressForm);
                    }
                });
            }
        }
    }

    /**
     * Atualizar dados do perfil
     * @param {HTMLFormElement} form - Formulário
     */
    async updateProfile(form) {
        if (!this.currentUser) return;

        try {
            this.updateLoadingUI('profile', true);

            const formData = new FormData(form);
            const profileData = {
                name: formData.get('name'),
                phone: formData.get('phone'),
                birth_date: formData.get('birth_date')
            };

            const { error } = await supabase.auth.updateUser({
                data: profileData
            });

            if (error) throw error;

            // Atualizar também na tabela profiles se existir
            await supabase
                .from('profiles')
                .upsert({
                    id: this.currentUser.id,
                    ...profileData,
                    updated_at: new Date().toISOString()
                });

            showSuccessToast('Perfil atualizado com sucesso!');

        } catch (error) {
            console.error('Erro ao atualizar perfil:', error);
            showErrorToast('Erro ao atualizar perfil: ' + error.message);
        } finally {
            this.updateLoadingUI('profile', false);
        }
    }

    /**
     * Atualizar senha
     * @param {HTMLFormElement} form - Formulário
     */
    async updatePassword(form) {
        try {
            this.updateLoadingUI('password', true);

            const formData = new FormData(form);
            const newPassword = formData.get('new_password');
            const confirmPassword = formData.get('confirm_password');

            if (newPassword !== confirmPassword) {
                showErrorToast('As senhas não coincidem');
                return;
            }

            const { error } = await supabase.auth.updateUser({
                password: newPassword
            });

            if (error) throw error;

            showSuccessToast('Senha atualizada com sucesso!');
            form.reset();

        } catch (error) {
            console.error('Erro ao atualizar senha:', error);
            showErrorToast('Erro ao atualizar senha: ' + error.message);
        } finally {
            this.updateLoadingUI('password', false);
        }
    }

    /**
     * Atualizar endereço
     * @param {HTMLFormElement} form - Formulário
     */
    async updateAddress(form) {
        if (!this.currentUser) return;

        try {
            this.updateLoadingUI('address', true);

            const formData = new FormData(form);
            const addressData = {
                street: formData.get('street'),
                number: formData.get('number'),
                complement: formData.get('complement'),
                neighborhood: formData.get('neighborhood'),
                city: formData.get('city'),
                state: formData.get('state'),
                cep: formData.get('cep')
            };

            const { error } = await supabase
                .from('user_addresses')
                .upsert({
                    user_id: this.currentUser.id,
                    ...addressData,
                    updated_at: new Date().toISOString()
                });

            if (error) throw error;

            showSuccessToast('Endereço atualizado com sucesso!');

        } catch (error) {
            console.error('Erro ao atualizar endereço:', error);
            showErrorToast('Erro ao atualizar endereço: ' + error.message);
        } finally {
            this.updateLoadingUI('address', false);
        }
    }

    /**
     * Buscar endereço por CEP
     * @param {string} cep - CEP
     * @param {HTMLFormElement} form - Formulário
     */
    async lookupCEP(cep, form) {
        try {
            const address = await fetchAddressByCEP(cep);

            form.querySelector('[name="street"]').value = address.street;
            form.querySelector('[name="neighborhood"]').value = address.neighborhood;
            form.querySelector('[name="city"]').value = address.city;
            form.querySelector('[name="state"]').value = address.state;

        } catch (error) {
            showErrorToast(error.message);
        }
    }

    /**
     * Carregar pedidos do usuário
     */
    async loadUserOrders() {
        if (!this.currentUser) return;

        try {
            const { data: orders, error } = await supabase
                .from('orders')
                .select(`
                    *,
                    order_items (
                        *,
                        products (name, image_url, slug)
                    )
                `)
                .eq('user_id', this.currentUser.id)
                .order('created_at', { ascending: false });

            if (error) throw error;

            this.renderUserOrders(orders);

        } catch (error) {
            console.error('Erro ao carregar pedidos:', error);
        }
    }

    /**
     * Renderizar pedidos do usuário
     * @param {Array} orders - Lista de pedidos
     */
    renderUserOrders(orders) {
        const container = document.querySelector('[data-user-orders]');
        if (!container) return;

        if (orders.length === 0) {
            container.innerHTML = `
                <div class="no-orders">
                    <h3>Nenhum pedido encontrado</h3>
                    <p>Você ainda não fez nenhum pedido.</p>
                    <a href="/produtos" class="btn-primary">Começar a comprar</a>
                </div>
            `;
            return;
        }

        container.innerHTML = orders.map(order => `
            <div class="order-card" data-order-id="${order.id}">
                <div class="order-header">
                    <div class="order-info">
                        <h3>Pedido #${order.order_number}</h3>
                        <p class="order-date">${formatDateTime(order.created_at)}</p>
                    </div>
                    <div class="order-status">
                        <span class="status-badge status-${order.status}">${order.status}</span>
                        <div class="order-total">${formatCurrency(order.total_amount)}</div>
                    </div>
                </div>
                <div class="order-items">
                    ${order.order_items.map(item => `
                        <div class="order-item">
                            <img src="${item.products.image_url || '/assets/img/placeholder.jpg'}" 
                                 alt="${item.products.name}">
                            <div class="item-details">
                                <h4>${item.products.name}</h4>
                                <p>Quantidade: ${item.quantity}</p>
                                <p class="item-price">${formatCurrency(item.price)}</p>
                            </div>
                        </div>
                    `).join('')}
                </div>
                <div class="order-actions">
                    <button type="button" 
                            class="btn-secondary" 
                            data-track-order 
                            data-order-id="${order.id}">
                        Rastrear pedido
                    </button>
                    ${order.status === 'delivered' ? 
                        `<button type="button" 
                                 class="btn-primary" 
                                 data-reorder 
                                 data-order-id="${order.id}">
                            Pedir novamente
                         </button>` : ''
                    }
                </div>
            </div>
        `).join('');
    }

    // ==================== UTILITÁRIOS DE UI ====================

    /**
     * Atualizar estado de loading na UI
     * @param {string} context - Contexto do loading
     * @param {boolean} isLoading - Se está carregando
     */
    updateLoadingUI(context, isLoading) {
        const buttons = document.querySelectorAll(`[data-loading-context="${context}"]`);
        
        buttons.forEach(button => {
            button.disabled = isLoading;
            
            if (isLoading) {
                button.dataset.originalText = button.textContent;
                button.innerHTML = '<span class="loading-spinner"></span> Carregando...';
            } else {
                button.textContent = button.dataset.originalText || button.textContent.replace('Carregando...', '').trim();
            }
        });
    }

    /**
     * Inicializar event listeners gerais
     */
    initEventListeners() {
        // Formulários de autenticação
        const loginForm = document.querySelector('[data-login-form]');
        if (loginForm) {
            loginForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const formData = new FormData(loginForm);
                this.login(formData.get('email'), formData.get('password'));
            });
        }

        const registerForm = document.querySelector('[data-register-form]');
        if (registerForm) {
            registerForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const formData = new FormData(registerForm);
                this.register({
                    email: formData.get('email'),
                    password: formData.get('password'),
                    name: formData.get('name'),
                    phone: formData.get('phone')
                });
            });
        }

        // Botões de logout
        document.addEventListener('click', (e) => {
            if (e.target.matches('[data-logout]')) {
                e.preventDefault();
                this.logout();
            }
        });

        // Botão de checkout
        document.addEventListener('click', (e) => {
            if (e.target.matches('[data-checkout]')) {
                e.preventDefault();
                this.startCheckout();
            }
        });

        // Verificar sucesso do checkout na URL
        if (window.location.pathname === '/checkout/success') {
            const urlParams = new URLSearchParams(window.location.search);
            const sessionId = urlParams.get('session_id');
            if (sessionId) {
                this.handleCheckoutSuccess(sessionId);
            }
        }
    }
}

// ==================== INICIALIZAÇÃO ====================

// Inicializar quando DOM carregar
document.addEventListener('DOMContentLoaded', () => {
    window.vitaSeptemClient = new VitaSeptemClient();
});

// Exportar classe para uso global
export default VitaSeptemClient;