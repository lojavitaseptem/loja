/**
 * Admin Panel JavaScript - Sistema de e-commerce VitaSeptem
 * Painel administrativo
 * 
 * Inclui:
 * - Autenticação restrita (somente admin)
 * - Sidebar responsiva
 * - Dashboard com gráficos e KPIs
 * - CRUD de produtos
 * - Gerenciamento de pedidos
 * - Clientes
 * - Estoque
 * - Financeiro e relatórios
 * - Configurações da loja
 * - Marketing e integrações
 * - Notificações em tempo real
 */

import { 
    supabase,
    getStripe, 
    formatCurrency,
    formatDate,
    formatDateTime,
    showSuccessToast,
    showErrorToast,
    showInfoToast,
    showConfirmModal,
    storage,
    debounce,
    generateId,
    slugify
} from './utils.js';

// ==================== CLASSE PRINCIPAL ====================

class VitaSeptemAdmin {
    constructor() {
        this.currentUser = null;
        this.isLoading = false;
        this.charts = {};
        this.subscriptions = [];
        
        this.init();
    }

    /**
     * Inicializar sistema administrativo
     */
    async init() {
        await this.initAuth();
        this.initSidebar();
        this.initDashboard();
        this.initProducts();
        this.initOrders();
        this.initCustomers();
        this.initInventory();
        this.initFinancial();
        this.initSettings();
        this.initMarketing();
        this.initNotifications();
        this.initEventListeners();
        
        console.log('VitaSeptem Admin inicializado');
    }

    // ==================== AUTENTICAÇÃO ADMIN ====================

    /**
     * Inicializar autenticação administrativa
     */
    async initAuth() {
        try {
            // Verificar se há usuário logado
            const { data: { user } } = await supabase.auth.getUser();
            
            if (user) {
                // Verificar se é admin
                const isAdmin = await this.checkAdminPermissions(user);
                
                if (isAdmin) {
                    this.currentUser = user;
                    this.updateAuthUI();
                } else {
                    // Não é admin, redirecionar
                    this.redirectToLogin('Acesso negado. Você não tem permissões de administrador.');
                    return;
                }
            } else {
                // Não está logado, redirecionar para login
                this.redirectToLogin();
                return;
            }

            // Escutar mudanças no estado de autenticação
            supabase.auth.onAuthStateChange(async (event, session) => {
                if (event === 'SIGNED_IN') {
                    const isAdmin = await this.checkAdminPermissions(session.user);
                    
                    if (isAdmin) {
                        this.currentUser = session.user;
                        this.updateAuthUI();
                        showSuccessToast('Login administrativo realizado com sucesso!');
                    } else {
                        this.redirectToLogin('Acesso negado. Você não tem permissões de administrador.');
                    }
                } else if (event === 'SIGNED_OUT') {
                    this.currentUser = null;
                    this.redirectToLogin();
                }
            });

        } catch (error) {
            console.error('Erro na inicialização da auth admin:', error);
            this.redirectToLogin('Erro na autenticação');
        }
    }

    /**
     * Verificar se usuário tem permissões de admin
     * @param {Object} user - Usuário
     * @returns {Promise<boolean>} True se é admin
     */
    async checkAdminPermissions(user) {
        try {
            const { data: profile, error } = await supabase
                .from('user_profiles')
                .select('role, permissions')
                .eq('user_id', user.id)
                .single();

            if (error && error.code !== 'PGRST116') throw error;

            // Verificar se tem role admin ou permissões específicas
            return profile && (
                profile.role === 'admin' || 
                profile.role === 'super_admin' ||
                (profile.permissions && profile.permissions.includes('admin_access'))
            );

        } catch (error) {
            console.error('Erro ao verificar permissões:', error);
            return false;
        }
    }

    /**
     * Redirecionar para login
     * @param {string} message - Mensagem de erro (opcional)
     */
    redirectToLogin(message = '') {
        if (message) {
            showErrorToast(message);
        }
        
        // Guardar URL atual para redirecionamento após login
        storage.set('redirect_after_login', window.location.pathname);
        
        // Redirecionar para página de login
        setTimeout(() => {
            window.location.href = '/admin/login';
        }, 2000);
    }

    /**
     * Realizar logout administrativo
     */
    async logout() {
        try {
            const confirmed = await showConfirmModal(
                'Logout',
                'Tem certeza que deseja sair do painel administrativo?',
                'Sair'
            );

            if (!confirmed) return;

            const { error } = await supabase.auth.signOut();
            if (error) throw error;
            
        } catch (error) {
            console.error('Erro no logout admin:', error);
            showErrorToast('Erro ao fazer logout');
        }
    }

    /**
     * Atualizar interface de autenticação
     */
    updateAuthUI() {
        const userMenus = document.querySelectorAll('[data-admin-user-menu]');
        
        userMenus.forEach(menu => {
            const userName = menu.querySelector('[data-admin-user-name]');
            if (userName && this.currentUser) {
                userName.textContent = this.currentUser.user_metadata?.name || 
                                     this.currentUser.email.split('@')[0];
            }
        });
    }

    // ==================== SIDEBAR ====================

    /**
     * Inicializar sidebar responsiva
     */
    initSidebar() {
        const sidebar = document.querySelector('[data-admin-sidebar]');
        const sidebarToggle = document.querySelector('[data-sidebar-toggle]');
        const sidebarOverlay = document.querySelector('[data-sidebar-overlay]');

        if (!sidebar || !sidebarToggle) return;

        // Toggle sidebar
        sidebarToggle.addEventListener('click', () => {
            const isOpen = sidebar.classList.toggle('open');
            document.body.classList.toggle('sidebar-open', isOpen);
            
            if (sidebarOverlay) {
                sidebarOverlay.style.display = isOpen ? 'block' : 'none';
            }
        });

        // Fechar sidebar ao clicar no overlay
        if (sidebarOverlay) {
            sidebarOverlay.addEventListener('click', () => {
                sidebar.classList.remove('open');
                document.body.classList.remove('sidebar-open');
                sidebarOverlay.style.display = 'none';
            });
        }

        // Menu navigation
        const menuItems = sidebar.querySelectorAll('[data-menu-item]');
        menuItems.forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                
                const target = item.dataset.menuItem;
                this.navigateToSection(target);
                
                // Fechar sidebar no mobile
                if (window.innerWidth <= 768) {
                    sidebar.classList.remove('open');
                    document.body.classList.remove('sidebar-open');
                    if (sidebarOverlay) {
                        sidebarOverlay.style.display = 'none';
                    }
                }
            });
        });

        // Submenu toggle
        const submenuToggles = sidebar.querySelectorAll('[data-submenu-toggle]');
        submenuToggles.forEach(toggle => {
            toggle.addEventListener('click', (e) => {
                e.preventDefault();
                const submenu = toggle.nextElementSibling;
                const isOpen = submenu.classList.toggle('open');
                toggle.classList.toggle('open', isOpen);
            });
        });
    }

    /**
     * Navegar para seção específica
     * @param {string} section - Seção de destino
     */
    navigateToSection(section) {
        // Esconder todas as seções
        const sections = document.querySelectorAll('[data-admin-section]');
        sections.forEach(s => s.style.display = 'none');

        // Mostrar seção alvo
        const targetSection = document.querySelector(`[data-admin-section="${section}"]`);
        if (targetSection) {
            targetSection.style.display = 'block';
            
            // Carregar dados da seção se necessário
            this.loadSectionData(section);
        }

        // Atualizar menu ativo
        const menuItems = document.querySelectorAll('[data-menu-item]');
        menuItems.forEach(item => {
            item.classList.toggle('active', item.dataset.menuItem === section);
        });

        // Atualizar URL sem recarregar página
        history.pushState(null, null, `/admin#${section}`);
    }

    /**
     * Carregar dados específicos da seção
     * @param {string} section - Seção
     */
    async loadSectionData(section) {
        switch (section) {
            case 'dashboard':
                await this.loadDashboardData();
                break;
            case 'products':
                await this.loadProductsData();
                break;
            case 'orders':
                await this.loadOrdersData();
                break;
            case 'customers':
                await this.loadCustomersData();
                break;
            case 'inventory':
                await this.loadInventoryData();
                break;
            case 'financial':
                await this.loadFinancialData();
                break;
            case 'settings':
                await this.loadSettingsData();
                break;
            case 'marketing':
                await this.loadMarketingData();
                break;
        }
    }

    // ==================== DASHBOARD ====================

    /**
     * Inicializar dashboard
     */
    initDashboard() {
        this.initCharts();
        this.loadDashboardData();
    }

    /**
     * Inicializar gráficos do dashboard
     */
    async initCharts() {
        // Importar Chart.js dinamicamente
        if (typeof Chart === 'undefined') {
            await this.loadChartJS();
        }

        this.initSalesChart();
        this.initProductsChart();
        this.initCustomersChart();
    }

    /**
     * Carregar Chart.js
     */
    async loadChartJS() {
        return new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'https://cdn.jsdelivr.net/npm/chart.js@3.9.1/dist/chart.min.js';
            script.onload = resolve;
            script.onerror = reject;
            document.head.appendChild(script);
        });
    }

    /**
     * Inicializar gráfico de vendas
     */
    initSalesChart() {
        const canvas = document.getElementById('salesChart');
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        this.charts.sales = new Chart(ctx, {
            type: 'line',
            data: {
                labels: [],
                datasets: [{
                    label: 'Vendas (R$)',
                    data: [],
                    borderColor: '#3b82f6',
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    tension: 0.4,
                    fill: true
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: (value) => formatCurrency(value)
                        }
                    }
                }
            }
        });
    }

    /**
     * Inicializar gráfico de produtos
     */
    initProductsChart() {
        const canvas = document.getElementById('productsChart');
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        this.charts.products = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: [],
                datasets: [{
                    data: [],
                    backgroundColor: [
                        '#3b82f6',
                        '#10b981', 
                        '#f59e0b',
                        '#ef4444',
                        '#8b5cf6'
                    ]
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        position: 'bottom'
                    }
                }
            }
        });
    }

    /**
     * Inicializar gráfico de clientes
     */
    initCustomersChart() {
        const canvas = document.getElementById('customersChart');
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        this.charts.customers = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: [],
                datasets: [{
                    label: 'Novos Clientes',
                    data: [],
                    backgroundColor: '#10b981'
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true
                    }
                }
            }
        });
    }

    /**
     * Carregar dados do dashboard
     */
    async loadDashboardData() {
        try {
            this.showLoadingState('dashboard', true);

            // Carregar KPIs em paralelo
            const [
                salesData,
                ordersData,
                customersData,
                productsData,
                chartData
            ] = await Promise.all([
                this.getSalesKPI(),
                this.getOrdersKPI(), 
                this.getCustomersKPI(),
                this.getProductsKPI(),
                this.getChartData()
            ]);

            // Atualizar KPIs na UI
            this.updateKPIs({
                sales: salesData,
                orders: ordersData,
                customers: customersData,
                products: productsData
            });

            // Atualizar gráficos
            this.updateCharts(chartData);

            // Carregar atividade recente
            await this.loadRecentActivity();

        } catch (error) {
            console.error('Erro ao carregar dados do dashboard:', error);
            showErrorToast('Erro ao carregar dashboard');
        } finally {
            this.showLoadingState('dashboard', false);
        }
    }

    /**
     * Obter KPI de vendas
     */
    async getSalesKPI() {
        const { data, error } = await supabase
            .from('orders')
            .select('total_amount, created_at')
            .gte('created_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString())
            .eq('status', 'completed');

        if (error) throw error;

        const total = data.reduce((sum, order) => sum + order.total_amount, 0);
        const count = data.length;

        return { total, count };
    }

    /**
     * Obter KPI de pedidos
     */
    async getOrdersKPI() {
        const { data, error } = await supabase
            .from('orders')
            .select('id, status, created_at')
            .gte('created_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());

        if (error) throw error;

        const total = data.length;
        const pending = data.filter(order => order.status === 'pending').length;
        const completed = data.filter(order => order.status === 'completed').length;

        return { total, pending, completed };
    }

    /**
     * Obter KPI de clientes
     */
    async getCustomersKPI() {
        const { data, error } = await supabase
            .from('user_profiles')
            .select('created_at')
            .gte('created_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString());

        if (error) throw error;

        return { total: data.length };
    }

    /**
     * Obter KPI de produtos
     */
    async getProductsKPI() {
        const { data, error } = await supabase
            .from('products')
            .select('status, stock_quantity');

        if (error) throw error;

        const total = data.length;
        const active = data.filter(product => product.status === 'active').length;
        const lowStock = data.filter(product => product.stock_quantity < 10).length;

        return { total, active, lowStock };
    }

    /**
     * Obter dados para gráficos
     */
    async getChartData() {
        // Dados de vendas por dia (últimos 30 dias)
        const { data: salesData, error: salesError } = await supabase
            .from('orders')
            .select('total_amount, created_at')
            .gte('created_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString())
            .eq('status', 'completed')
            .order('created_at');

        if (salesError) throw salesError;

        // Dados de produtos por categoria
        const { data: productsData, error: productsError } = await supabase
            .from('products')
            .select('category')
            .eq('status', 'active');

        if (productsError) throw productsError;

        // Dados de novos clientes por dia
        const { data: customersData, error: customersError } = await supabase
            .from('user_profiles')
            .select('created_at')
            .gte('created_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString())
            .order('created_at');

        if (customersError) throw customersError;

        return {
            sales: this.processSalesChartData(salesData),
            products: this.processProductsChartData(productsData),
            customers: this.processCustomersChartData(customersData)
        };
    }

    /**
     * Processar dados do gráfico de vendas
     */
    processSalesChartData(data) {
        const last30Days = [];
        for (let i = 29; i >= 0; i--) {
            const date = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
            last30Days.push(date.toISOString().split('T')[0]);
        }

        const salesByDay = {};
        data.forEach(sale => {
            const date = sale.created_at.split('T')[0];
            salesByDay[date] = (salesByDay[date] || 0) + sale.total_amount;
        });

        return {
            labels: last30Days.map(date => formatDate(date)),
            data: last30Days.map(date => salesByDay[date] || 0)
        };
    }

    /**
     * Processar dados do gráfico de produtos
     */
    processProductsChartData(data) {
        const categories = {};
        data.forEach(product => {
            const category = product.category || 'Sem categoria';
            categories[category] = (categories[category] || 0) + 1;
        });

        return {
            labels: Object.keys(categories),
            data: Object.values(categories)
        };
    }

    /**
     * Processar dados do gráfico de clientes
     */
    processCustomersChartData(data) {
        const last7Days = [];
        for (let i = 6; i >= 0; i--) {
            const date = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
            last7Days.push(date.toISOString().split('T')[0]);
        }

        const customersByDay = {};
        data.forEach(customer => {
            const date = customer.created_at.split('T')[0];
            customersByDay[date] = (customersByDay[date] || 0) + 1;
        });

        return {
            labels: last7Days.map(date => formatDate(date)),
            data: last7Days.map(date => customersByDay[date] || 0)
        };
    }

    /**
     * Atualizar KPIs na interface
     */
    updateKPIs(kpis) {
        // Vendas
        const salesTotal = document.querySelector('[data-kpi="sales-total"]');
        const salesCount = document.querySelector('[data-kpi="sales-count"]');
        if (salesTotal) salesTotal.textContent = formatCurrency(kpis.sales.total);
        if (salesCount) salesCount.textContent = kpis.sales.count.toString();

        // Pedidos
        const ordersTotal = document.querySelector('[data-kpi="orders-total"]');
        const ordersPending = document.querySelector('[data-kpi="orders-pending"]');
        const ordersCompleted = document.querySelector('[data-kpi="orders-completed"]');
        if (ordersTotal) ordersTotal.textContent = kpis.orders.total.toString();
        if (ordersPending) ordersPending.textContent = kpis.orders.pending.toString();
        if (ordersCompleted) ordersCompleted.textContent = kpis.orders.completed.toString();

        // Clientes
        const customersTotal = document.querySelector('[data-kpi="customers-total"]');
        if (customersTotal) customersTotal.textContent = kpis.customers.total.toString();

        // Produtos
        const productsTotal = document.querySelector('[data-kpi="products-total"]');
        const productsActive = document.querySelector('[data-kpi="products-active"]');
        const productsLowStock = document.querySelector('[data-kpi="products-low-stock"]');
        if (productsTotal) productsTotal.textContent = kpis.products.total.toString();
        if (productsActive) productsActive.textContent = kpis.products.active.toString();
        if (productsLowStock) productsLowStock.textContent = kpis.products.lowStock.toString();
    }

    /**
     * Atualizar gráficos
     */
    updateCharts(chartData) {
        // Gráfico de vendas
        if (this.charts.sales) {
            this.charts.sales.data.labels = chartData.sales.labels;
            this.charts.sales.data.datasets[0].data = chartData.sales.data;
            this.charts.sales.update();
        }

        // Gráfico de produtos
        if (this.charts.products) {
            this.charts.products.data.labels = chartData.products.labels;
            this.charts.products.data.datasets[0].data = chartData.products.data;
            this.charts.products.update();
        }

        // Gráfico de clientes
        if (this.charts.customers) {
            this.charts.customers.data.labels = chartData.customers.labels;
            this.charts.customers.data.datasets[0].data = chartData.customers.data;
            this.charts.customers.update();
        }
    }

    /**
     * Carregar atividade recente
     */
    async loadRecentActivity() {
        try {
            const { data, error } = await supabase
                .from('orders')
                .select(`
                    id,
                    order_number,
                    total_amount,
                    status,
                    created_at,
                    user_profiles (name, email)
                `)
                .order('created_at', { ascending: false })
                .limit(10);

            if (error) throw error;

            this.renderRecentActivity(data);

        } catch (error) {
            console.error('Erro ao carregar atividade recente:', error);
        }
    }

    /**
     * Renderizar atividade recente
     */
    renderRecentActivity(activities) {
        const container = document.querySelector('[data-recent-activity]');
        if (!container) return;

        if (activities.length === 0) {
            container.innerHTML = '<p class="no-activity">Nenhuma atividade recente</p>';
            return;
        }

        container.innerHTML = activities.map(activity => `
            <div class="activity-item">
                <div class="activity-icon">
                    <i class="icon-shopping-cart"></i>
                </div>
                <div class="activity-details">
                    <p class="activity-title">Pedido #${activity.order_number}</p>
                    <p class="activity-description">
                        ${activity.user_profiles?.name || activity.user_profiles?.email || 'Cliente'} - 
                        ${formatCurrency(activity.total_amount)}
                    </p>
                    <span class="activity-time">${formatDateTime(activity.created_at)}</span>
                </div>
                <div class="activity-status">
                    <span class="status-badge status-${activity.status}">${activity.status}</span>
                </div>
            </div>
        `).join('');
    }

    // ==================== PRODUTOS ====================

    /**
     * Inicializar seção de produtos
     */
    initProducts() {
        this.initProductSearch();
        this.initProductForm();
        this.initProductFilters();
    }

    /**
     * Carregar dados dos produtos
     */
    async loadProductsData(filters = {}) {
        try {
            this.showLoadingState('products', true);

            let query = supabase
                .from('products')
                .select('*');

            // Aplicar filtros
            if (filters.search) {
                query = query.or(`name.ilike.%${filters.search}%,description.ilike.%${filters.search}%`);
            }

            if (filters.category) {
                query = query.eq('category', filters.category);
            }

            if (filters.status) {
                query = query.eq('status', filters.status);
            }

            // Ordenação
            const orderBy = filters.orderBy || 'created_at';
            const ascending = filters.ascending !== false;
            query = query.order(orderBy, { ascending });

            // Paginação
            const page = filters.page || 1;
            const limit = filters.limit || 20;
            const offset = (page - 1) * limit;
            
            query = query.range(offset, offset + limit - 1);

            const { data: products, error } = await query;

            if (error) throw error;

            this.renderProductsTable(products);

        } catch (error) {
            console.error('Erro ao carregar produtos:', error);
            showErrorToast('Erro ao carregar produtos');
        } finally {
            this.showLoadingState('products', false);
        }
    }

    /**
     * Renderizar tabela de produtos
     */
    renderProductsTable(products) {
        const tbody = document.querySelector('[data-products-table] tbody');
        if (!tbody) return;

        if (products.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="8" class="no-data">Nenhum produto encontrado</td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = products.map(product => `
            <tr data-product-id="${product.id}">
                <td class="product-image">
                    <img src="${product.image_url || '/assets/img/placeholder.jpg'}" alt="${product.name}">
                </td>
                <td class="product-name">
                    <strong>${product.name}</strong>
                    <small>${product.sku}</small>
                </td>
                <td class="product-category">${product.category || '-'}</td>
                <td class="product-price">${formatCurrency(product.price)}</td>
                <td class="product-stock">
                    <span class="stock-badge ${product.stock_quantity < 10 ? 'low-stock' : ''}">
                        ${product.stock_quantity}
                    </span>
                </td>
                <td class="product-status">
                    <span class="status-badge status-${product.status}">${product.status}</span>
                </td>
                <td class="product-date">${formatDate(product.created_at)}</td>
                <td class="product-actions">
                    <button type="button" 
                            class="btn-icon btn-edit" 
                            data-edit-product="${product.id}"
                            title="Editar">
                        ✏️
                    </button>
                    <button type="button" 
                            class="btn-icon btn-delete" 
                            data-delete-product="${product.id}"
                            title="Excluir">
                        🗑️
                    </button>
                    <button type="button" 
                            class="btn-icon btn-duplicate" 
                            data-duplicate-product="${product.id}"
                            title="Duplicar">
                        📄
                    </button>
                </td>
            </tr>
        `).join('');
    }

    /**
     * Inicializar busca de produtos
     */
    initProductSearch() {
        const searchInput = document.querySelector('[data-product-search]');
        if (!searchInput) return;

        const debouncedSearch = debounce((query) => {
            this.loadProductsData({ search: query });
        }, 300);

        searchInput.addEventListener('input', (e) => {
            debouncedSearch(e.target.value.trim());
        });
    }

    /**
     * Inicializar filtros de produtos
     */
    initProductFilters() {
        const filterForm = document.querySelector('[data-product-filters]');
        if (!filterForm) return;

        filterForm.addEventListener('change', () => {
            const formData = new FormData(filterForm);
            const filters = {
                category: formData.get('category'),
                status: formData.get('status'),
                orderBy: formData.get('orderBy'),
                ascending: formData.get('orderDirection') !== 'desc'
            };

            // Remover valores vazios
            Object.keys(filters).forEach(key => {
                if (!filters[key] && filters[key] !== false) {
                    delete filters[key];
                }
            });

            this.loadProductsData(filters);
        });
    }

    /**
     * Inicializar formulário de produtos
     */
    initProductForm() {
        const form = document.querySelector('[data-product-form]');
        if (!form) return;

        form.addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveProduct(form);
        });

        // Auto-gerar slug
        const nameInput = form.querySelector('[name="name"]');
        const slugInput = form.querySelector('[name="slug"]');
        
        if (nameInput && slugInput) {
            nameInput.addEventListener('input', debounce(() => {
                if (!slugInput.dataset.userModified) {
                    slugInput.value = slugify(nameInput.value);
                }
            }, 300));

            slugInput.addEventListener('input', () => {
                slugInput.dataset.userModified = 'true';
            });
        }

        // Upload de imagens
        const imageInput = form.querySelector('[name="images"]');
        if (imageInput) {
            imageInput.addEventListener('change', (e) => {
                this.handleImageUpload(e.target.files);
            });
        }
    }

    /**
     * Salvar produto
     */
    async saveProduct(form) {
        try {
            this.showLoadingState('product-form', true);

            const formData = new FormData(form);
            const productId = form.dataset.productId;
            
            const productData = {
                name: formData.get('name'),
                slug: formData.get('slug'),
                description: formData.get('description'),
                short_description: formData.get('short_description'),
                sku: formData.get('sku'),
                price: parseFloat(formData.get('price')),
                compare_price: parseFloat(formData.get('compare_price')) || null,
                category: formData.get('category'),
                tags: formData.get('tags')?.split(',').map(tag => tag.trim()).filter(Boolean) || [],
                stock_quantity: parseInt(formData.get('stock_quantity')),
                weight: parseFloat(formData.get('weight')) || null,
                dimensions: {
                    length: parseFloat(formData.get('length')) || null,
                    width: parseFloat(formData.get('width')) || null,
                    height: parseFloat(formData.get('height')) || null
                },
                seo_title: formData.get('seo_title'),
                seo_description: formData.get('seo_description'),
                status: formData.get('status'),
                updated_at: new Date().toISOString()
            };

            let result;
            
            if (productId) {
                // Atualizar produto existente
                result = await supabase
                    .from('products')
                    .update(productData)
                    .eq('id', productId)
                    .select()
                    .single();
            } else {
                // Criar novo produto
                productData.created_at = new Date().toISOString();
                result = await supabase
                    .from('products')
                    .insert(productData)
                    .select()
                    .single();
            }

            if (result.error) throw result.error;

            showSuccessToast(productId ? 'Produto atualizado com sucesso!' : 'Produto criado com sucesso!');
            
            // Fechar modal/formulário
            this.closeProductModal();
            
            // Recarregar lista de produtos
            await this.loadProductsData();

        } catch (error) {
            console.error('Erro ao salvar produto:', error);
            showErrorToast('Erro ao salvar produto: ' + error.message);
        } finally {
            this.showLoadingState('product-form', false);
        }
    }

    /**
     * Editar produto
     */
    async editProduct(productId) {
        try {
            const { data: product, error } = await supabase
                .from('products')
                .select('*')
                .eq('id', productId)
                .single();

            if (error) throw error;

            this.openProductModal(product);

        } catch (error) {
            console.error('Erro ao carregar produto:', error);
            showErrorToast('Erro ao carregar produto');
        }
    }

    /**
     * Excluir produto
     */
    async deleteProduct(productId) {
        try {
            const confirmed = await showConfirmModal(
                'Excluir Produto',
                'Tem certeza que deseja excluir este produto? Esta ação não pode ser desfeita.',
                'Excluir'
            );

            if (!confirmed) return;

            const { error } = await supabase
                .from('products')
                .delete()
                .eq('id', productId);

            if (error) throw error;

            showSuccessToast('Produto excluído com sucesso!');
            
            // Recarregar lista
            await this.loadProductsData();

        } catch (error) {
            console.error('Erro ao excluir produto:', error);
            showErrorToast('Erro ao excluir produto');
        }
    }

    /**
     * Duplicar produto
     */
    async duplicateProduct(productId) {
        try {
            const { data: product, error } = await supabase
                .from('products')
                .select('*')
                .eq('id', productId)
                .single();

            if (error) throw error;

            // Remover campos únicos
            delete product.id;
            delete product.created_at;
            delete product.updated_at;
            
            // Modificar nome e slug
            product.name = `${product.name} (Cópia)`;
            product.slug = `${product.slug}-copy-${Date.now()}`;
            product.sku = `${product.sku}-COPY`;
            
            const { error: insertError } = await supabase
                .from('products')
                .insert(product);

            if (insertError) throw insertError;

            showSuccessToast('Produto duplicado com sucesso!');
            
            // Recarregar lista
            await this.loadProductsData();

        } catch (error) {
            console.error('Erro ao duplicar produto:', error);
            showErrorToast('Erro ao duplicar produto');
        }
    }

    /**
     * Abrir modal de produto
     */
    openProductModal(product = null) {
        const modal = document.querySelector('[data-product-modal]');
        const form = modal?.querySelector('[data-product-form]');
        
        if (!modal || !form) return;

        if (product) {
            // Preenchendo formulário com dados do produto
            form.dataset.productId = product.id;
            
            Object.keys(product).forEach(key => {
                const input = form.querySelector(`[name="${key}"]`);
                if (input) {
                    if (input.type === 'checkbox') {
                        input.checked = product[key];
                    } else {
                        input.value = product[key] || '';
                    }
                }
            });

            // Campos especiais
            if (product.tags && Array.isArray(product.tags)) {
                const tagsInput = form.querySelector('[name="tags"]');
                if (tagsInput) tagsInput.value = product.tags.join(', ');
            }

            if (product.dimensions) {
                ['length', 'width', 'height'].forEach(dim => {
                    const input = form.querySelector(`[name="${dim}"]`);
                    if (input) input.value = product.dimensions[dim] || '';
                });
            }
        } else {
            // Novo produto
            form.reset();
            delete form.dataset.productId;
        }

        modal.style.display = 'block';
    }

    /**
     * Fechar modal de produto
     */
    closeProductModal() {
        const modal = document.querySelector('[data-product-modal]');
        if (modal) {
            modal.style.display = 'none';
        }
    }

    /**
     * Lidar com upload de imagens
     */
    async handleImageUpload(files) {
        try {
            const uploadPromises = Array.from(files).map(async (file) => {
                const fileName = `products/${generateId()}-${file.name}`;
                
                const { data, error } = await supabase.storage
                    .from('images')
                    .upload(fileName, file);

                if (error) throw error;

                const { data: { publicUrl } } = supabase.storage
                    .from('images')
                    .getPublicUrl(fileName);

                return publicUrl;
            });

            const imageUrls = await Promise.all(uploadPromises);
            
            // Adicionar URLs às imagens do produto
            this.addProductImages(imageUrls);

        } catch (error) {
            console.error('Erro no upload de imagens:', error);
            showErrorToast('Erro ao fazer upload das imagens');
        }
    }

    /**
     * Adicionar imagens ao produto
     */
    addProductImages(imageUrls) {
        const container = document.querySelector('[data-product-images]');
        if (!container) return;

        imageUrls.forEach(url => {
            const imageDiv = document.createElement('div');
            imageDiv.className = 'product-image-item';
            imageDiv.innerHTML = `
                <img src="${url}" alt="Imagem do produto">
                <button type="button" class="btn-remove-image" data-image-url="${url}">×</button>
                <input type="hidden" name="image_urls[]" value="${url}">
            `;

            container.appendChild(imageDiv);
        });
    }

    // ==================== PEDIDOS ====================

    /**
     * Inicializar seção de pedidos
     */
    initOrders() {
        this.initOrderFilters();
        this.initOrderActions();
    }

    /**
     * Carregar dados dos pedidos
     */
    async loadOrdersData(filters = {}) {
        try {
            this.showLoadingState('orders', true);

            let query = supabase
                .from('orders')
                .select(`
                    *,
                    user_profiles (name, email),
                    order_items (
                        *,
                        products (name, image_url)
                    )
                `);

            // Aplicar filtros
            if (filters.search) {
                query = query.or(`order_number.ilike.%${filters.search}%`);
            }

            if (filters.status) {
                query = query.eq('status', filters.status);
            }

            if (filters.dateFrom) {
                query = query.gte('created_at', filters.dateFrom);
            }

            if (filters.dateTo) {
                query = query.lte('created_at', filters.dateTo);
            }

            // Ordenação
            query = query.order('created_at', { ascending: false });

            // Paginação
            const page = filters.page || 1;
            const limit = filters.limit || 20;
            const offset = (page - 1) * limit;
            
            query = query.range(offset, offset + limit - 1);

            const { data: orders, error } = await query;

            if (error) throw error;

            this.renderOrdersTable(orders);

        } catch (error) {
            console.error('Erro ao carregar pedidos:', error);
            showErrorToast('Erro ao carregar pedidos');
        } finally {
            this.showLoadingState('orders', false);
        }
    }

    /**
     * Renderizar tabela de pedidos
     */
    renderOrdersTable(orders) {
        const tbody = document.querySelector('[data-orders-table] tbody');
        if (!tbody) return;

        if (orders.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="7" class="no-data">Nenhum pedido encontrado</td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = orders.map(order => `
            <tr data-order-id="${order.id}">
                <td class="order-number">
                    <strong>#${order.order_number}</strong>
                </td>
                <td class="order-customer">
                    <div class="customer-info">
                        <strong>${order.user_profiles?.name || 'N/A'}</strong>
                        <small>${order.user_profiles?.email || ''}</small>
                    </div>
                </td>
                <td class="order-items">
                    <span class="items-count">${order.order_items.length} item(s)</span>
                </td>
                <td class="order-total">
                    <strong>${formatCurrency(order.total_amount)}</strong>
                </td>
                <td class="order-status">
                    <select class="status-select" data-order-id="${order.id}" data-current-status="${order.status}">
                        <option value="pending" ${order.status === 'pending' ? 'selected' : ''}>Pendente</option>
                        <option value="confirmed" ${order.status === 'confirmed' ? 'selected' : ''}>Confirmado</option>
                        <option value="processing" ${order.status === 'processing' ? 'selected' : ''}>Processando</option>
                        <option value="shipped" ${order.status === 'shipped' ? 'selected' : ''}>Enviado</option>
                        <option value="delivered" ${order.status === 'delivered' ? 'selected' : ''}>Entregue</option>
                        <option value="cancelled" ${order.status === 'cancelled' ? 'selected' : ''}>Cancelado</option>
                    </select>
                </td>
                <td class="order-date">
                    ${formatDateTime(order.created_at)}
                </td>
                <td class="order-actions">
                    <button type="button" 
                            class="btn-icon btn-view" 
                            data-view-order="${order.id}"
                            title="Ver detalhes">
                        👁️
                    </button>
                    <button type="button" 
                            class="btn-icon btn-print" 
                            data-print-order="${order.id}"
                            title="Imprimir">
                        🖨️
                    </button>
                </td>
            </tr>
        `).join('');
    }

    /**
     * Inicializar filtros de pedidos
     */
    initOrderFilters() {
        const filterForm = document.querySelector('[data-order-filters]');
        if (!filterForm) return;

        const debouncedFilter = debounce(() => {
            const formData = new FormData(filterForm);
            const filters = {
                search: formData.get('search'),
                status: formData.get('status'),
                dateFrom: formData.get('dateFrom'),
                dateTo: formData.get('dateTo')
            };

            // Remover valores vazios
            Object.keys(filters).forEach(key => {
                if (!filters[key]) delete filters[key];
            });

            this.loadOrdersData(filters);
        }, 300);

        filterForm.addEventListener('input', debouncedFilter);
        filterForm.addEventListener('change', debouncedFilter);
    }

    /**
     * Inicializar ações de pedidos
     */
    initOrderActions() {
        document.addEventListener('change', (e) => {
            if (e.target.matches('.status-select')) {
                const orderId = e.target.dataset.orderId;
                const newStatus = e.target.value;
                const currentStatus = e.target.dataset.currentStatus;
                
                if (newStatus !== currentStatus) {
                    this.updateOrderStatus(orderId, newStatus, currentStatus);
                }
            }
        });

        document.addEventListener('click', (e) => {
            if (e.target.matches('[data-view-order]')) {
                const orderId = e.target.dataset.viewOrder;
                this.viewOrderDetails(orderId);
            }

            if (e.target.matches('[data-print-order]')) {
                const orderId = e.target.dataset.printOrder;
                this.printOrder(orderId);
            }
        });
    }

    /**
     * Atualizar status do pedido
     */
    async updateOrderStatus(orderId, newStatus, currentStatus) {
        try {
            const { error } = await supabase
                .from('orders')
                .update({ 
                    status: newStatus,
                    updated_at: new Date().toISOString()
                })
                .eq('id', orderId);

            if (error) throw error;

            showSuccessToast('Status do pedido atualizado!');

            // Enviar notificação ao cliente (implementar webhook ou email)
            await this.notifyOrderStatusChange(orderId, newStatus);

        } catch (error) {
            console.error('Erro ao atualizar status:', error);
            showErrorToast('Erro ao atualizar status do pedido');
            
            // Reverter select
            const select = document.querySelector(`[data-order-id="${orderId}"]`);
            if (select) select.value = currentStatus;
        }
    }

    /**
     * Visualizar detalhes do pedido
     */
    async viewOrderDetails(orderId) {
        try {
            const { data: order, error } = await supabase
                .from('orders')
                .select(`
                    *,
                    user_profiles (name, email, phone),
                    order_items (
                        *,
                        products (name, image_url, sku)
                    ),
                    user_addresses (*)
                `)
                .eq('id', orderId)
                .single();

            if (error) throw error;

            this.showOrderModal(order);

        } catch (error) {
            console.error('Erro ao carregar detalhes do pedido:', error);
            showErrorToast('Erro ao carregar detalhes do pedido');
        }
    }

    /**
     * Mostrar modal com detalhes do pedido
     */
    showOrderModal(order) {
        const modal = document.createElement('div');
        modal.className = 'order-modal-overlay';
        modal.innerHTML = `
            <div class="order-modal">
                <div class="modal-header">
                    <h2>Pedido #${order.order_number}</h2>
                    <button class="modal-close">×</button>
                </div>
                <div class="modal-body">
                    <div class="order-details-grid">
                        <div class="order-info">
                            <h3>Informações do Pedido</h3>
                            <p><strong>Status:</strong> <span class="status-badge status-${order.status}">${order.status}</span></p>
                            <p><strong>Data:</strong> ${formatDateTime(order.created_at)}</p>
                            <p><strong>Total:</strong> ${formatCurrency(order.total_amount)}</p>
                            <p><strong>Método de Pagamento:</strong> ${order.payment_method || 'N/A'}</p>
                        </div>
                        
                        <div class="customer-info">
                            <h3>Cliente</h3>
                            <p><strong>Nome:</strong> ${order.user_profiles?.name || 'N/A'}</p>
                            <p><strong>Email:</strong> ${order.user_profiles?.email || 'N/A'}</p>
                            <p><strong>Telefone:</strong> ${order.user_profiles?.phone || 'N/A'}</p>
                        </div>
                        
                        ${order.user_addresses ? `
                            <div class="shipping-address">
                                <h3>Endereço de Entrega</h3>
                                <p>${order.user_addresses.street}, ${order.user_addresses.number}</p>
                                ${order.user_addresses.complement ? `<p>${order.user_addresses.complement}</p>` : ''}
                                <p>${order.user_addresses.neighborhood}</p>
                                <p>${order.user_addresses.city}, ${order.user_addresses.state}</p>
                                <p>CEP: ${order.user_addresses.cep}</p>
                            </div>
                        ` : ''}
                    </div>
                    
                    <div class="order-items">
                        <h3>Itens do Pedido</h3>
                        <div class="items-list">
                            ${order.order_items.map(item => `
                                <div class="order-item">
                                    <img src="${item.products.image_url || '/assets/img/placeholder.jpg'}" alt="${item.products.name}">
                                    <div class="item-details">
                                        <h4>${item.products.name}</h4>
                                        <p>SKU: ${item.products.sku}</p>
                                        <p>Quantidade: ${item.quantity}</p>
                                        <p>Preço unitário: ${formatCurrency(item.price)}</p>
                                        <p><strong>Total: ${formatCurrency(item.price * item.quantity)}</strong></p>
                                    </div>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn-secondary modal-close">Fechar</button>
                    <button type="button" class="btn-primary" data-print-order="${order.id}">Imprimir</button>
                </div>
            </div>
        `;

        document.body.appendChild(modal);

        // Event listeners
        modal.querySelectorAll('.modal-close').forEach(btn => {
            btn.addEventListener('click', () => modal.remove());
        });

        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.remove();
        });
    }

    /**
     * Imprimir pedido
     */
    async printOrder(orderId) {
        try {
            const { data: order, error } = await supabase
                .from('orders')
                .select(`
                    *,
                    user_profiles (name, email, phone),
                    order_items (
                        *,
                        products (name, sku)
                    ),
                    user_addresses (*)
                `)
                .eq('id', orderId)
                .single();

            if (error) throw error;

            // Criar conteúdo para impressão
            const printContent = this.generatePrintContent(order);
            
            // Abrir janela de impressão
            const printWindow = window.open('', '', 'width=800,height=600');
            printWindow.document.write(printContent);
            printWindow.document.close();
            printWindow.print();

        } catch (error) {
            console.error('Erro ao imprimir pedido:', error);
            showErrorToast('Erro ao imprimir pedido');
        }
    }

    /**
     * Gerar conteúdo para impressão
     */
    generatePrintContent(order) {
        return `
            <!DOCTYPE html>
            <html>
            <head>
                <title>Pedido #${order.order_number}</title>
                <style>
                    body { font-family: Arial, sans-serif; margin: 20px; }
                    .header { text-align: center; margin-bottom: 30px; }
                    .order-info { margin-bottom: 20px; }
                    .section { margin-bottom: 20px; }
                    .items-table { width: 100%; border-collapse: collapse; }
                    .items-table th, .items-table td { border: 1px solid #ddd; padding: 10px; text-align: left; }
                    .total { font-weight: bold; font-size: 18px; text-align: right; margin-top: 20px; }
                    @media print { .no-print { display: none; } }
                </style>
            </head>
            <body>
                <div class="header">
                    <h1>VitaSeptem</h1>
                    <h2>Pedido #${order.order_number}</h2>
                </div>
                
                <div class="section">
                    <h3>Informações do Pedido</h3>
                    <p><strong>Data:</strong> ${formatDateTime(order.created_at)}</p>
                    <p><strong>Status:</strong> ${order.status}</p>
                </div>
                
                <div class="section">
                    <h3>Cliente</h3>
                    <p><strong>Nome:</strong> ${order.user_profiles?.name || 'N/A'}</p>
                    <p><strong>Email:</strong> ${order.user_profiles?.email || 'N/A'}</p>
                    <p><strong>Telefone:</strong> ${order.user_profiles?.phone || 'N/A'}</p>
                </div>
                
                ${order.user_addresses ? `
                    <div class="section">
                        <h3>Endereço de Entrega</h3>
                        <p>${order.user_addresses.street}, ${order.user_addresses.number}</p>
                        ${order.user_addresses.complement ? `<p>${order.user_addresses.complement}</p>` : ''}
                        <p>${order.user_addresses.neighborhood}</p>
                        <p>${order.user_addresses.city}, ${order.user_addresses.state}</p>
                        <p>CEP: ${order.user_addresses.cep}</p>
                    </div>
                ` : ''}
                
                <div class="section">
                    <h3>Itens do Pedido</h3>
                    <table class="items-table">
                        <thead>
                            <tr>
                                <th>Produto</th>
                                <th>SKU</th>
                                <th>Quantidade</th>
                                <th>Preço Unitário</th>
                                <th>Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${order.order_items.map(item => `
                                <tr>
                                    <td>${item.products.name}</td>
                                    <td>${item.products.sku}</td>
                                    <td>${item.quantity}</td>
                                    <td>${formatCurrency(item.price)}</td>
                                    <td>${formatCurrency(item.price * item.quantity)}</td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
                
                <div class="total">
                    Total: ${formatCurrency(order.total_amount)}
                </div>
                
                <div class="no-print" style="margin-top: 30px; text-align: center;">
                    <button onclick="window.print()">Imprimir</button>
                    <button onclick="window.close()">Fechar</button>
                </div>
            </body>
            </html>
        `;
    }

    // ==================== CLIENTES ====================

    /**
     * Inicializar seção de clientes
     */
    initCustomers() {
        this.initCustomerSearch();
        this.initCustomerFilters();
    }

    /**
     * Carregar dados dos clientes
     */
    async loadCustomersData(filters = {}) {
        try {
            this.showLoadingState('customers', true);

            let query = supabase
                .from('user_profiles')
                .select(`
                    *,
                    orders (id, total_amount, created_at)
                `);

            // Aplicar filtros
            if (filters.search) {
                query = query.or(`name.ilike.%${filters.search}%,email.ilike.%${filters.search}%`);
            }

            if (filters.dateFrom) {
                query = query.gte('created_at', filters.dateFrom);
            }

            if (filters.dateTo) {
                query = query.lte('created_at', filters.dateTo);
            }

            // Ordenação
            query = query.order('created_at', { ascending: false });

            const { data: customers, error } = await query;

            if (error) throw error;

            // Processar dados dos clientes
            const processedCustomers = customers.map(customer => ({
                ...customer,
                totalOrders: customer.orders?.length || 0,
                totalSpent: customer.orders?.reduce((sum, order) => sum + order.total_amount, 0) || 0,
                lastOrder: customer.orders?.length > 0 
                    ? customer.orders.sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0]
                    : null
            }));

            this.renderCustomersTable(processedCustomers);

        } catch (error) {
            console.error('Erro ao carregar clientes:', error);
            showErrorToast('Erro ao carregar clientes');
        } finally {
            this.showLoadingState('customers', false);
        }
    }

    /**
     * Renderizar tabela de clientes
     */
    renderCustomersTable(customers) {
        const tbody = document.querySelector('[data-customers-table] tbody');
        if (!tbody) return;

        if (customers.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" class="no-data">Nenhum cliente encontrado</td>
                </tr>
            `;
            return;
        }

        tbody.innerHTML = customers.map(customer => `
            <tr data-customer-id="${customer.id}">
                <td class="customer-name">
                    <div class="customer-info">
                        <strong>${customer.name || 'N/A'}</strong>
                        <small>${customer.email}</small>
                    </div>
                </td>
                <td class="customer-phone">${customer.phone || '-'}</td>
                <td class="customer-orders">
                    <span class="orders-count">${customer.totalOrders}</span>
                </td>
                <td class="customer-spent">
                    <strong>${formatCurrency(customer.totalSpent)}</strong>
                </td>
                <td class="customer-last-order">
                    ${customer.lastOrder ? formatDate(customer.lastOrder.created_at) : 'Nunca'}
                </td>
                <td class="customer-actions">
                    <button type="button" 
                            class="btn-icon btn-view" 
                            data-view-customer="${customer.id}"
                            title="Ver perfil">
                        👁️
                    </button>
                    <button type="button" 
                            class="btn-icon btn-orders" 
                            data-customer-orders="${customer.id}"
                            title="Ver pedidos">
                        📋
                    </button>
                </td>
            </tr>
        `).join('');
    }

    /**
     * Inicializar busca de clientes
     */
    initCustomerSearch() {
        const searchInput = document.querySelector('[data-customer-search]');
        if (!searchInput) return;

        const debouncedSearch = debounce((query) => {
            this.loadCustomersData({ search: query });
        }, 300);

        searchInput.addEventListener('input', (e) => {
            debouncedSearch(e.target.value.trim());
        });
    }

    /**
     * Inicializar filtros de clientes
     */
    initCustomerFilters() {
        const filterForm = document.querySelector('[data-customer-filters]');
        if (!filterForm) return;

        filterForm.addEventListener('change', () => {
            const formData = new FormData(filterForm);
            const filters = {
                dateFrom: formData.get('dateFrom'),
                dateTo: formData.get('dateTo')
            };

            // Remover valores vazios
            Object.keys(filters).forEach(key => {
                if (!filters[key]) delete filters[key];
            });

            this.loadCustomersData(filters);
        });
    }

    // ==================== ESTOQUE ====================

    /**
     * Inicializar seção de estoque
     */
    initInventory() {
        this.loadInventoryData();
        this.initStockAlerts();
    }

    /**
     * Carregar dados do estoque
     */
    async loadInventoryData() {
        try {
            this.showLoadingState('inventory', true);

            const { data: products, error } = await supabase
                .from('products')
                .select('id, name, sku, stock_quantity, stock_reserved, price')
                .eq('status', 'active')
                .order('stock_quantity', { ascending: true });

            if (error) throw error;

            this.renderInventoryTable(products);
            this.updateStockAlerts(products);

        } catch (error) {
            console.error('Erro ao carregar estoque:', error);
            showErrorToast('Erro ao carregar estoque');
        } finally {
            this.showLoadingState('inventory', false);
        }
    }

    /**
     * Renderizar tabela de estoque
     */
    renderInventoryTable(products) {
        const tbody = document.querySelector('[data-inventory-table] tbody');
        if (!tbody) return;

        tbody.innerHTML = products.map(product => `
            <tr data-product-id="${product.id}" class="${product.stock_quantity < 10 ? 'low-stock' : ''}">
                <td class="product-name">
                    <strong>${product.name}</strong>
                    <small>${product.sku}</small>
                </td>
                <td class="stock-available">
                    <span class="stock-badge ${product.stock_quantity < 10 ? 'low-stock' : ''}">
                        ${product.stock_quantity}
                    </span>
                </td>
                <td class="stock-reserved">${product.stock_reserved || 0}</td>
                <td class="stock-total">${product.stock_quantity + (product.stock_reserved || 0)}</td>
                <td class="stock-value">${formatCurrency(product.price * product.stock_quantity)}</td>
                <td class="stock-actions">
                    <button type="button" 
                            class="btn-icon btn-adjust" 
                            data-adjust-stock="${product.id}"
                            title="Ajustar estoque">
                        ⚙️
                    </button>
                </td>
            </tr>
        `).join('');
    }

    /**
     * Inicializar alertas de estoque
     */
    initStockAlerts() {
        document.addEventListener('click', (e) => {
            if (e.target.matches('[data-adjust-stock]')) {
                const productId = e.target.dataset.adjustStock;
                this.showStockAdjustModal(productId);
            }
        });
    }

    /**
     * Mostrar modal de ajuste de estoque
     */
    async showStockAdjustModal(productId) {
        try {
            const { data: product, error } = await supabase
                .from('products')
                .select('id, name, sku, stock_quantity')
                .eq('id', productId)
                .single();

            if (error) throw error;

            const modal = document.createElement('div');
            modal.className = 'stock-modal-overlay';
            modal.innerHTML = `
                <div class="stock-modal">
                    <div class="modal-header">
                        <h3>Ajustar Estoque</h3>
                        <button class="modal-close">×</button>
                    </div>
                    <div class="modal-body">
                        <div class="product-info">
                            <h4>${product.name}</h4>
                            <p>SKU: ${product.sku}</p>
                            <p>Estoque atual: <strong>${product.stock_quantity}</strong></p>
                        </div>
                        <form data-stock-adjust-form>
                            <input type="hidden" name="product_id" value="${product.id}">
                            <div class="form-group">
                                <label>Tipo de Ajuste:</label>
                                <select name="adjustment_type" required>
                                    <option value="">Selecione...</option>
                                    <option value="add">Entrada</option>
                                    <option value="remove">Saída</option>
                                    <option value="set">Definir quantidade</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label>Quantidade:</label>
                                <input type="number" name="quantity" min="0" required>
                            </div>
                            <div class="form-group">
                                <label>Motivo:</label>
                                <select name="reason" required>
                                    <option value="">Selecione...</option>
                                    <option value="purchase">Compra</option>
                                    <option value="return">Devolução</option>
                                    <option value="damage">Produto danificado</option>
                                    <option value="lost">Produto perdido</option>
                                    <option value="correction">Correção de inventário</option>
                                    <option value="other">Outro</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label>Observações:</label>
                                <textarea name="notes" rows="3"></textarea>
                            </div>
                        </form>
                    </div>
                    <div class="modal-footer">
                        <button type="button" class="btn-secondary modal-close">Cancelar</button>
                        <button type="submit" class="btn-primary" form="stock-adjust-form">Ajustar Estoque</button>
                    </div>
                </div>
            `;

            document.body.appendChild(modal);

            // Event listeners
            modal.querySelectorAll('.modal-close').forEach(btn => {
                btn.addEventListener('click', () => modal.remove());
            });

            modal.querySelector('[data-stock-adjust-form]').addEventListener('submit', (e) => {
                e.preventDefault();
                this.adjustStock(e.target, modal);
            });

        } catch (error) {
            console.error('Erro ao mostrar modal de ajuste:', error);
            showErrorToast('Erro ao carregar dados do produto');
        }
    }

    /**
     * Ajustar estoque
     */
    async adjustStock(form, modal) {
        try {
            const formData = new FormData(form);
            const productId = formData.get('product_id');
            const adjustmentType = formData.get('adjustment_type');
            const quantity = parseInt(formData.get('quantity'));
            const reason = formData.get('reason');
            const notes = formData.get('notes');

            // Buscar estoque atual
            const { data: product, error: fetchError } = await supabase
                .from('products')
                .select('stock_quantity')
                .eq('id', productId)
                .single();

            if (fetchError) throw fetchError;

            let newQuantity;
            switch (adjustmentType) {
                case 'add':
                    newQuantity = product.stock_quantity + quantity;
                    break;
                case 'remove':
                    newQuantity = Math.max(0, product.stock_quantity - quantity);
                    break;
                case 'set':
                    newQuantity = quantity;
                    break;
                default:
                    throw new Error('Tipo de ajuste inválido');
            }

            // Atualizar estoque
            const { error: updateError } = await supabase
                .from('products')
                .update({ 
                    stock_quantity: newQuantity,
                    updated_at: new Date().toISOString()
                })
                .eq('id', productId);

            if (updateError) throw updateError;

            // Registrar movimento no histórico
            const { error: logError } = await supabase
                .from('stock_movements')
                .insert({
                    product_id: productId,
                    movement_type: adjustmentType,
                    quantity: quantity,
                    previous_quantity: product.stock_quantity,
                    new_quantity: newQuantity,
                    reason: reason,
                    notes: notes,
                    user_id: this.currentUser.id,
                    created_at: new Date().toISOString()
                });

            if (logError) throw logError;

            showSuccessToast('Estoque ajustado com sucesso!');
            modal.remove();
            
            // Recarregar dados do estoque
            await this.loadInventoryData();

        } catch (error) {
            console.error('Erro ao ajustar estoque:', error);
            showErrorToast('Erro ao ajustar estoque: ' + error.message);
        }
    }

    /**
     * Atualizar alertas de estoque
     */
    updateStockAlerts(products) {
        const lowStockProducts = products.filter(p => p.stock_quantity < 10);
        const alertContainer = document.querySelector('[data-stock-alerts]');
        
        if (!alertContainer) return;

        if (lowStockProducts.length === 0) {
            alertContainer.innerHTML = '<p class="no-alerts">Nenhum produto com estoque baixo</p>';
            return;
        }

        alertContainer.innerHTML = `
            <div class="alert alert-warning">
                <h4>⚠️ Produtos com Estoque Baixo (${lowStockProducts.length})</h4>
                <ul>
                    ${lowStockProducts.map(product => `
                        <li>${product.name} - ${product.stock_quantity} unidades restantes</li>
                    `).join('')}
                </ul>
            </div>
        `;
    }

    // ==================== FINANCEIRO ====================

    /**
     * Inicializar seção financeira
     */
    initFinancial() {
        this.loadFinancialData();
        this.initFinancialFilters();
    }

    /**
     * Carregar dados financeiros
     */
    async loadFinancialData(period = '30days') {
        try {
            this.showLoadingState('financial', true);

            const dateFrom = this.getDateFromPeriod(period);
            
            const [
                salesData,
                paymentsData,
                expensesData
            ] = await Promise.all([
                this.getSalesData(dateFrom),
                this.getPaymentsData(dateFrom),
                this.getExpensesData(dateFrom)
            ]);

            this.updateFinancialDashboard({
                sales: salesData,
                payments: paymentsData,
                expenses: expensesData,
                period: period
            });

        } catch (error) {
            console.error('Erro ao carregar dados financeiros:', error);
            showErrorToast('Erro ao carregar relatório financeiro');
        } finally {
            this.showLoadingState('financial', false);
        }
    }

    /**
     * Obter data inicial baseada no período
     */
    getDateFromPeriod(period) {
        const now = new Date();
        let daysBack;

        switch (period) {
            case '7days': daysBack = 7; break;
            case '30days': daysBack = 30; break;
            case '90days': daysBack = 90; break;
            case '365days': daysBack = 365; break;
            default: daysBack = 30;
        }

        return new Date(now.getTime() - daysBack * 24 * 60 * 60 * 1000).toISOString();
    }

    /**
     * Obter dados de vendas
     */
    async getSalesData(dateFrom) {
        const { data, error } = await supabase
            .from('orders')
            .select('total_amount, payment_method, status, created_at')
            .gte('created_at', dateFrom)
            .in('status', ['completed', 'delivered']);

        if (error) throw error;

        const totalRevenue = data.reduce((sum, order) => sum + order.total_amount, 0);
        const totalOrders = data.length;
        const averageOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

        const byPaymentMethod = data.reduce((acc, order) => {
            const method = order.payment_method || 'unknown';
            acc[method] = (acc[method] || 0) + order.total_amount;
            return acc;
        }, {});

        return {
            totalRevenue,
            totalOrders,
            averageOrderValue,
            byPaymentMethod
        };
    }

    /**
     * Obter dados de pagamentos (via Stripe)
     */
    async getPaymentsData(dateFrom) {
        try {
            // Aqui você faria uma chamada para a API do Stripe
            // Por simplicidade, vou simular os dados
            return {
                totalProcessed: 0,
                fees: 0,
                netAmount: 0,
                chargebacks: 0
            };
        } catch (error) {
            console.error('Erro ao buscar dados do Stripe:', error);
            return {
                totalProcessed: 0,
                fees: 0,
                netAmount: 0,
                chargebacks: 0
            };
        }
    }

    /**
     * Obter dados de despesas
     */
    async getExpensesData(dateFrom) {
        // Implementar quando tiver tabela de despesas
        return {
            totalExpenses: 0,
            byCategory: {}
        };
    }

    /**
     * Atualizar dashboard financeiro
     */
    updateFinancialDashboard(data) {
        // Atualizar KPIs
        const elements = {
            totalRevenue: document.querySelector('[data-financial="total-revenue"]'),
            totalOrders: document.querySelector('[data-financial="total-orders"]'),
            averageOrder: document.querySelector('[data-financial="average-order"]'),
            netProfit: document.querySelector('[data-financial="net-profit"]')
        };

        if (elements.totalRevenue) {
            elements.totalRevenue.textContent = formatCurrency(data.sales.totalRevenue);
        }

        if (elements.totalOrders) {
            elements.totalOrders.textContent = data.sales.totalOrders.toString();
        }

        if (elements.averageOrder) {
            elements.averageOrder.textContent = formatCurrency(data.sales.averageOrderValue);
        }

        const netProfit = data.sales.totalRevenue - data.expenses.totalExpenses;
        if (elements.netProfit) {
            elements.netProfit.textContent = formatCurrency(netProfit);
        }

        // Atualizar gráfico de métodos de pagamento
        this.updatePaymentMethodsChart(data.sales.byPaymentMethod);
    }

    /**
     * Atualizar gráfico de métodos de pagamento
     */
    updatePaymentMethodsChart(data) {
        const canvas = document.getElementById('paymentMethodsChart');
        if (!canvas || !data) return;

        const ctx = canvas.getContext('2d');
        
        if (this.charts.paymentMethods) {
            this.charts.paymentMethods.destroy();
        }

        this.charts.paymentMethods = new Chart(ctx, {
            type: 'pie',
            data: {
                labels: Object.keys(data),
                datasets: [{
                    data: Object.values(data),
                    backgroundColor: [
                        '#3b82f6',
                        '#10b981',
                        '#f59e0b',
                        '#ef4444'
                    ]
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        position: 'bottom'
                    },
                    tooltip: {
                        callbacks: {
                            label: (context) => {
                                const label = context.label || '';
                                const value = formatCurrency(context.raw);
                                return `${label}: ${value}`;
                            }
                        }
                    }
                }
            }
        });
    }

    /**
     * Inicializar filtros financeiros
     */
    initFinancialFilters() {
        const periodSelect = document.querySelector('[data-financial-period]');
        if (!periodSelect) return;

        periodSelect.addEventListener('change', (e) => {
            this.loadFinancialData(e.target.value);
        });
    }

    // ==================== CONFIGURAÇÕES ====================

    /**
     * Inicializar seção de configurações
     */
    initSettings() {
        this.initSettingsTabs();
        this.loadSettingsData();
    }

    /**
     * Inicializar tabs de configurações
     */
    initSettingsTabs() {
        const tabs = document.querySelectorAll('[data-settings-tab]');
        const panels = document.querySelectorAll('[data-settings-panel]');

        tabs.forEach(tab => {
            tab.addEventListener('click', (e) => {
                e.preventDefault();
                const target = tab.dataset.settingsTab;

                // Atualizar tabs
                tabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');

                // Atualizar panels
                panels.forEach(panel => {
                    panel.style.display = panel.dataset.settingsPanel === target ? 'block' : 'none';
                });
            });
        });
    }

    /**
     * Carregar dados das configurações
     */
    async loadSettingsData() {
        try {
            const { data: settings, error } = await supabase
                .from('app_settings')
                .select('*');

            if (error) throw error;

            this.populateSettingsForm(settings);

        } catch (error) {
            console.error('Erro ao carregar configurações:', error);
        }
    }

    /**
     * Preencher formulário de configurações
     */
    populateSettingsForm(settings) {
        const settingsMap = {};
        settings.forEach(setting => {
            settingsMap[setting.key] = setting.value;
        });

        // Preencher campos do formulário
        Object.keys(settingsMap).forEach(key => {
            const input = document.querySelector(`[name="${key}"]`);
            if (input) {
                if (input.type === 'checkbox') {
                    input.checked = settingsMap[key] === 'true';
                } else {
                    input.value = settingsMap[key] || '';
                }
            }
        });
    }

    // ==================== MARKETING ====================

    /**
     * Inicializar seção de marketing
     */
    initMarketing() {
        this.initMarketingForms();
        this.loadMarketingData();
    }

    /**
     * Inicializar formulários de marketing
     */
    initMarketingForms() {
        const forms = document.querySelectorAll('[data-marketing-form]');
        
        forms.forEach(form => {
            form.addEventListener('submit', (e) => {
                e.preventDefault();
                this.saveMarketingSettings(form);
            });
        });
    }

    /**
     * Carregar dados de marketing
     */
    async loadMarketingData() {
        try {
            const { data: settings, error } = await supabase
                .from('marketing_settings')
                .select('*');

            if (error) throw error;

            this.populateMarketingForms(settings);

        } catch (error) {
            console.error('Erro ao carregar configurações de marketing:', error);
        }
    }

    /**
     * Preencher formulários de marketing
     */
    populateMarketingForms(settings) {
        const settingsMap = {};
        settings.forEach(setting => {
            settingsMap[setting.key] = setting.value;
        });

        // Preencher campos
        Object.keys(settingsMap).forEach(key => {
            const input = document.querySelector(`[name="${key}"]`);
            if (input) {
                if (input.type === 'checkbox') {
                    input.checked = settingsMap[key] === 'true';
                } else {
                    input.value = settingsMap[key] || '';
                }
            }
        });
    }

    /**
     * Salvar configurações de marketing
     */
    async saveMarketingSettings(form) {
        try {
            this.showLoadingState('marketing', true);

            const formData = new FormData(form);
            const settings = [];

            for (const [key, value] of formData.entries()) {
                settings.push({
                    key,
                    value: value.toString(),
                    updated_at: new Date().toISOString()
                });
            }

            // Adicionar checkboxes desmarcados
            const checkboxes = form.querySelectorAll('input[type="checkbox"]');
            checkboxes.forEach(checkbox => {
                if (!formData.has(checkbox.name)) {
                    settings.push({
                        key: checkbox.name,
                        value: 'false',
                        updated_at: new Date().toISOString()
                    });
                }
            });

            const { error } = await supabase
                .from('marketing_settings')
                .upsert(settings);

            if (error) throw error;

            showSuccessToast('Configurações de marketing salvas!');

        } catch (error) {
            console.error('Erro ao salvar configurações de marketing:', error);
            showErrorToast('Erro ao salvar configurações');
        } finally {
            this.showLoadingState('marketing', false);
        }
    }

    // ==================== NOTIFICAÇÕES EM TEMPO REAL ====================

    /**
     * Inicializar sistema de notificações
     */
    initNotifications() {
        this.setupRealtimeSubscriptions();
    }

    /**
     * Configurar assinaturas em tempo real
     */
    setupRealtimeSubscriptions() {
        // Novos pedidos
        const ordersSubscription = supabase
            .channel('orders')
            .on('postgres_changes', 
                { event: 'INSERT', schema: 'public', table: 'orders' },
                (payload) => this.handleNewOrder(payload.new)
            )
            .on('postgres_changes',
                { event: 'UPDATE', schema: 'public', table: 'orders' },
                (payload) => this.handleOrderUpdate(payload.new)
            )
            .subscribe();

        // Produtos com estoque baixo
        const stockSubscription = supabase
            .channel('stock')
            .on('postgres_changes',
                { event: 'UPDATE', schema: 'public', table: 'products' },
                (payload) => this.handleStockUpdate(payload.new)
            )
            .subscribe();

        this.subscriptions.push(ordersSubscription, stockSubscription);
    }

    /**
     * Lidar com novo pedido
     */
    handleNewOrder(order) {
        // Mostrar notificação
        this.showNotification('Novo pedido recebido!', `Pedido #${order.order_number} - ${formatCurrency(order.total_amount)}`, 'success');
        
        // Atualizar dashboard se estiver na tela
        if (document.querySelector('[data-admin-section="dashboard"]').style.display !== 'none') {
            this.loadDashboardData();
        }

        // Atualizar lista de pedidos se estiver na tela
        if (document.querySelector('[data-admin-section="orders"]').style.display !== 'none') {
            this.loadOrdersData();
        }
    }

    /**
     * Lidar com atualização de pedido
     */
    handleOrderUpdate(order) {
        // Atualizar interface se necessário
        const orderRow = document.querySelector(`[data-order-id="${order.id}"]`);
        if (orderRow) {
            const statusSelect = orderRow.querySelector('.status-select');
            if (statusSelect) {
                statusSelect.value = order.status;
            }
        }
    }

    /**
     * Lidar com atualização de estoque
     */
    handleStockUpdate(product) {
        if (product.stock_quantity < 10) {
            this.showNotification(
                'Estoque baixo!',
                `${product.name} tem apenas ${product.stock_quantity} unidades em estoque`,
                'warning'
            );
        }

        // Atualizar interface de estoque se estiver na tela
        if (document.querySelector('[data-admin-section="inventory"]').style.display !== 'none') {
            this.loadInventoryData();
        }
    }

    /**
     * Mostrar notificação personalizada
     */
    showNotification(title, message, type = 'info') {
        // Usar sistema de toasts existente
        switch (type) {
            case 'success':
                showSuccessToast(`${title}: ${message}`);
                break;
            case 'warning':
                showInfoToast(`${title}: ${message}`);
                break;
            default:
                showInfoToast(`${title}: ${message}`);
        }

        // Adicionar à lista de notificações se existir
        this.addToNotificationsList(title, message, type);
    }

    /**
     * Adicionar à lista de notificações
     */
    addToNotificationsList(title, message, type) {
        const notificationsList = document.querySelector('[data-notifications-list]');
        if (!notificationsList) return;

        const notification = document.createElement('div');
        notification.className = `notification notification-${type}`;
        notification.innerHTML = `
            <div class="notification-header">
                <strong>${title}</strong>
                <span class="notification-time">${formatDateTime(new Date())}</span>
            </div>
            <div class="notification-message">${message}</div>
            <button class="notification-close">×</button>
        `;

        notification.querySelector('.notification-close').addEventListener('click', () => {
            notification.remove();
        });

        notificationsList.insertBefore(notification, notificationsList.firstChild);

        // Limitar número de notificações
        const notifications = notificationsList.querySelectorAll('.notification');
        if (notifications.length > 10) {
            notifications[notifications.length - 1].remove();
        }
    }

    /**
     * Notificar mudança de status do pedido
     */
    async notifyOrderStatusChange(orderId, newStatus) {
        // Implementar envio de email ou webhook
        // Por simplicidade, apenas log
        console.log(`Pedido ${orderId} mudou para status: ${newStatus}`);
    }

    // ==================== UTILITÁRIOS ====================

    /**
     * Mostrar/ocultar estado de loading
     */
    showLoadingState(section, isLoading) {
        const loadingElements = document.querySelectorAll(`[data-loading="${section}"]`);
        const contentElements = document.querySelectorAll(`[data-content="${section}"]`);

        loadingElements.forEach(el => {
            el.style.display = isLoading ? 'block' : 'none';
        });

        contentElements.forEach(el => {
            el.style.display = isLoading ? 'none' : 'block';
        });
    }

    /**
     * Inicializar event listeners gerais
     */
    initEventListeners() {
        // Botão de logout
        document.addEventListener('click', (e) => {
            if (e.target.matches('[data-admin-logout]')) {
                e.preventDefault();
                this.logout();
            }
        });

        // Navegação por hash na URL
        window.addEventListener('hashchange', () => {
            const hash = window.location.hash.slice(1);
            if (hash) {
                this.navigateToSection(hash);
            }
        });

        // Carregar seção inicial baseada na URL
        const initialHash = window.location.hash.slice(1) || 'dashboard';
        this.navigateToSection(initialHash);

        // Event listeners específicos dos produtos
        document.addEventListener('click', (e) => {
            if (e.target.matches('[data-edit-product]')) {
                const productId = e.target.dataset.editProduct;
                this.editProduct(productId);
            }

            if (e.target.matches('[data-delete-product]')) {
                const productId = e.target.dataset.deleteProduct;
                this.deleteProduct(productId);
            }

            if (e.target.matches('[data-duplicate-product]')) {
                const productId = e.target.dataset.duplicateProduct;
                this.duplicateProduct(productId);
            }

            if (e.target.matches('[data-new-product]')) {
                this.openProductModal();
            }
        });

        // Fechar modais ao clicar no overlay
        document.addEventListener('click', (e) => {
            if (e.target.matches('.modal-overlay')) {
                e.target.closest('.modal-overlay').remove();
            }
        });
    }

    /**
     * Limpar recursos ao destruir
     */
    destroy() {
        // Cancelar assinaturas em tempo real
        this.subscriptions.forEach(subscription => {
            supabase.removeChannel(subscription);
        });

        // Destruir gráficos
        Object.values(this.charts).forEach(chart => {
            if (chart && chart.destroy) {
                chart.destroy();
            }
        });
    }
}

// ==================== INICIALIZAÇÃO ====================

// Inicializar quando DOM carregar
document.addEventListener('DOMContentLoaded', () => {
    window.vitaSeptemAdmin = new VitaSeptemAdmin();
});

// Limpar recursos ao sair da página
window.addEventListener('beforeunload', () => {
    if (window.vitaSeptemAdmin) {
        window.vitaSeptemAdmin.destroy();
    }
});

// Exportar classe para uso global
export default VitaSeptemAdmin;