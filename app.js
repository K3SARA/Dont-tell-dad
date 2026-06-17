// State Manager and Logic for 'තාත්තට කියන්න එපා' Restaurant POS System

// -----------------------------------------
// 1. INITIAL DEFAULT MENU DATA
// -----------------------------------------
const DEFAULT_MENU = [
    {
        id: 1,
        name: "Cheese Kottu",
        nameSi: "චීස් කොත්තු",
        category: "Kottu",
        price: 850,
        priceLarge: 1250,
        description: "Sri Lankan street favorite with chopped parotta, fresh veggies, spices, and loaded with rich creamy cheese sauce.",
        status: "available"
    },
    {
        id: 2,
        name: "Egg Kottu",
        nameSi: "බිත්තර කොත්තු",
        category: "Kottu",
        price: 650,
        priceLarge: null,
        description: "Classic street-style egg kottu tossed with freshly shredded vegetables and aromatic curry gravy.",
        status: "available"
    },
    {
        id: 3,
        name: "Roast Chicken Kottu",
        nameSi: "රෝස්ට් චිකන් කොත්තු",
        category: "Kottu",
        price: 800,
        priceLarge: 1150,
        description: "Crispy shredded roast chicken mixed with spicy stir-fried parotta flakes, onions, and chili paste.",
        status: "available"
    },
    {
        id: 4,
        name: "Chicken Biryani",
        nameSi: "චිකන් බිරියානි",
        category: "Rice Dishes",
        price: 950,
        priceLarge: 1400,
        description: "Fragrant basmati rice cooked with whole spices, served with a spiced chicken leg, boiled egg, minchi sambol, and raita.",
        status: "available"
    },
    {
        id: 5,
        name: "Devilled Chicken Fried Rice",
        nameSi: "ඩෙවල් චිකන් ෆ්‍රයිඩ් රයිස්",
        category: "Rice Dishes",
        price: 850,
        priceLarge: 1200,
        description: "Wok-fried rice tossed with egg and veggies, topped with a generous portion of sweet and spicy devilled chicken.",
        status: "available"
    },
    {
        id: 6,
        name: "Egg Fried Rice",
        nameSi: "බිත්තර ෆ්‍රයිඩ් රයිස්",
        category: "Rice Dishes",
        price: 600,
        priceLarge: 850,
        description: "Light and fluffy wok-fried rice with farm eggs, spring onions, and carrots. Served with chili paste.",
        status: "available"
    },
    {
        id: 7,
        name: "Hot Butter Cuttlefish",
        nameSi: "හොට් බටර් කැටල්ෆිෂ්",
        category: "Appetizers",
        price: 1300,
        priceLarge: null,
        description: "Crispy batter-fried cuttlefish rings tossed in butter, spring onions, dried chilies, and local spices. Highly recommended!",
        status: "available"
    },
    {
        id: 8,
        name: "Devilled Chicken Portion",
        nameSi: "ඩෙවල් චිකන් පෝෂන්",
        category: "Appetizers",
        price: 900,
        priceLarge: null,
        description: "Tender chicken chunks fried and cooked with capsicums, onions, tomatoes, and home-made spicy devilled sauce.",
        status: "available"
    },
    {
        id: 9,
        name: "Watalappan",
        nameSi: "වටලප්පන්",
        category: "Desserts",
        price: 250,
        priceLarge: null,
        description: "Traditional Sri Lankan steamed custard made of rich coconut milk, jaggery, nutmeg, and cardamom. Topped with cashews.",
        status: "available"
    },
    {
        id: 10,
        name: "Ginger Beer (EGB)",
        nameSi: "ඉඟුරු බීර",
        category: "Beverages",
        price: 180,
        priceLarge: null,
        description: "Refreshing carbonated authentic Sri Lankan ginger beer drink.",
        status: "available"
    },
    {
        id: 11,
        name: "Fresh Woodapple Juice",
        nameSi: "දිවුල් ජූස්",
        category: "Beverages",
        price: 220,
        priceLarge: null,
        description: "Creamy, sweet and sour juice blended from local woodapple pulp, coconut milk, and a touch of sweetness.",
        status: "available"
    }
];

// -----------------------------------------
// 2. STATE OBJECT
// -----------------------------------------
let state = {
    menu: [],
    cart: [],
    discount: { type: 'percent', value: 0 }, // percentage or flat
    splitGuests: null,
    activeOrders: [],
    salesHistory: [],
    currentTab: 'tab-pos',
    selectedCategory: 'All',
    searchText: '',
    portionSelections: {}, // stores portion selection for menu items by id e.g. {1: 'regular', 4: 'large'}
    orderIdCounter: 1001,
    menuLayout: 'grid'
};

// -----------------------------------------
// 3. STORAGE & STATE LIFECYCLE
// -----------------------------------------
const STORAGE_KEY = 'restaurant_pos_state';
let remoteSaveTimer = null;
let databaseSyncAvailable = true;

function showLoginScreen(message = '') {
    const loginScreen = document.getElementById('login-screen');
    const appContainer = document.querySelector('.app-container');
    const loginError = document.getElementById('login-error');

    if (loginScreen) {
        loginScreen.hidden = false;
    }

    if (appContainer) {
        appContainer.classList.add('auth-pending');
        appContainer.setAttribute('aria-hidden', 'true');
    }

    if (loginError) {
        loginError.textContent = message;
    }
}

function showAuthenticatedApp() {
    const loginScreen = document.getElementById('login-screen');
    const appContainer = document.querySelector('.app-container');

    if (loginScreen) {
        loginScreen.hidden = true;
    }

    if (appContainer) {
        appContainer.classList.remove('auth-pending');
        appContainer.setAttribute('aria-hidden', 'false');
    }
}

async function checkSession() {
    try {
        const response = await fetch('/api/session', { cache: 'no-store' });
        return response.ok;
    } catch (e) {
        console.warn("Could not verify login session.", e);
        return false;
    }
}

function bindLoginControls() {
    const loginForm = document.getElementById('login-form');
    const logoutBtn = document.getElementById('logout-btn');

    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const usernameInput = document.getElementById('login-username');
            const passwordInput = document.getElementById('login-password');
            const submitBtn = document.getElementById('login-submit-btn');
            const loginError = document.getElementById('login-error');
            const username = usernameInput ? usernameInput.value.trim() : '';
            const password = passwordInput ? passwordInput.value : '';

            if (loginError) loginError.textContent = '';
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'Signing In...';
            }

            try {
                const response = await fetch('/api/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username, password })
                });

                if (!response.ok) {
                    const message = response.status === 503
                        ? 'Login is not configured on the server.'
                        : 'Invalid username or password.';
                    throw new Error(message);
                }

                window.location.reload();
            } catch (error) {
                if (loginError) loginError.textContent = error.message;
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Sign In';
                }
            }
        });
    }

    if (logoutBtn) {
        logoutBtn.addEventListener('click', async () => {
            try {
                await fetch('/api/logout', { method: 'POST' });
            } finally {
                window.location.reload();
            }
        });
    }
}

const CART_STORAGE_KEY = 'restaurant_pos_cart';

function saveTransientCart() {
    try {
        const orderTypeSelect = document.getElementById('order-type');
        const tableNumSelect = document.getElementById('table-number');
        const custNameInput = document.getElementById('customer-name');
        
        const cartState = {
            cart: state.cart,
            discount: state.discount,
            splitGuests: state.splitGuests,
            orderType: orderTypeSelect ? orderTypeSelect.value : 'dine-in',
            tableNumber: tableNumSelect ? tableNumSelect.value : 'Table 1',
            customerName: custNameInput ? custNameInput.value : ''
        };
        localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartState));
    } catch (e) {
        console.warn("Could not save transient cart to localStorage", e);
    }
}

function restoreTransientCart() {
    try {
        const raw = localStorage.getItem(CART_STORAGE_KEY);
        if (!raw) return;
        const cartState = JSON.parse(raw);
        
        state.cart = Array.isArray(cartState.cart) ? cartState.cart : [];
        state.discount = cartState.discount || { type: 'percent', value: 0 };
        state.splitGuests = cartState.splitGuests || null;
        
        const orderTypeSelect = document.getElementById('order-type');
        const tableNumSelect = document.getElementById('table-number');
        const custNameInput = document.getElementById('customer-name');
        
        if (orderTypeSelect && cartState.orderType) orderTypeSelect.value = cartState.orderType;
        if (tableNumSelect && cartState.tableNumber) tableNumSelect.value = cartState.tableNumber;
        if (custNameInput && cartState.customerName !== undefined) custNameInput.value = cartState.customerName;
    } catch (e) {
        console.warn("Could not restore transient cart from localStorage", e);
    }
}

function clearTransientCart() {
    try {
        localStorage.removeItem(CART_STORAGE_KEY);
    } catch (e) {
        console.warn("Could not clear transient cart from localStorage", e);
    }
}

function getPersistedState() {
    return {
        menu: state.menu,
        cart: state.cart,
        discount: state.discount,
        splitGuests: state.splitGuests,
        activeOrders: state.activeOrders,
        salesHistory: state.salesHistory,
        orderIdCounter: state.orderIdCounter,
        menuLayout: state.menuLayout
    };
}

function writeLocalState(data) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function readLocalState() {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : null;
}

function hydrateState(parsed) {
    state.menu = Array.isArray(parsed.menu) && parsed.menu.length
        ? parsed.menu
        : JSON.parse(JSON.stringify(DEFAULT_MENU));
    state.cart = Array.isArray(parsed.cart) ? parsed.cart : [];
    state.discount = parsed.discount || { type: 'percent', value: 0 };
    state.splitGuests = parsed.splitGuests || null;
    state.activeOrders = Array.isArray(parsed.activeOrders) ? parsed.activeOrders : [];
    state.salesHistory = Array.isArray(parsed.salesHistory) ? parsed.salesHistory : [];
    state.orderIdCounter = parsed.orderIdCounter || 1001;
    state.menuLayout = parsed.menuLayout || 'grid';

    // Re-establish transient session settings
    state.currentTab = 'tab-pos';
    state.selectedCategory = 'All';
    state.searchText = '';
    state.portionSelections = {};

    // Initialize portions mapping
    state.menu.forEach(item => {
        state.portionSelections[item.id] = 'regular';
    });
}

function saveState() {
    if (!databaseSyncAvailable) {
        try {
            const data = {
                menu: state.menu,
                activeOrders: state.activeOrders,
                salesHistory: state.salesHistory,
                orderIdCounter: state.orderIdCounter,
                menuLayout: state.menuLayout
            };
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        } catch (e) {
            console.error("Error saving offline state to localStorage:", e);
        }
    } else {
        try {
            localStorage.setItem('restaurant_pos_preferences', JSON.stringify({
                menuLayout: state.menuLayout
            }));
        } catch (e) {}
    }
}

async function loadState() {
    try {
        const prefs = localStorage.getItem('restaurant_pos_preferences');
        if (prefs) {
            const parsed = JSON.parse(prefs);
            state.menuLayout = parsed.menuLayout || 'grid';
        }
    } catch (e) {}

    if (databaseSyncAvailable) {
        try {
            const menuRes = await fetch('/api/menu');
            if (menuRes.status === 401) {
                showLoginScreen('Sign in to continue.');
                return;
            }
            if (menuRes.ok) {
                const dbMenu = await menuRes.json();
                state.menu = dbMenu.map(item => ({
                    id: item.id,
                    name: item.name,
                    nameSi: item.name_si || "",
                    category: item.category,
                    price: parseFloat(item.price),
                    priceLarge: item.price_large ? parseFloat(item.price_large) : null,
                    description: item.description || "",
                    status: item.status
                }));
            } else if (menuRes.status === 503) {
                databaseSyncAvailable = false;
            } else {
                console.warn("Server menu fetch returned error. Falling back to local storage.");
            }

            if (databaseSyncAvailable) {
                const ordersRes = await fetch('/api/orders');
                if (ordersRes.ok) {
                    state.activeOrders = await ordersRes.json();
                }
            }

            if (databaseSyncAvailable) {
                const localStartOfDay = new Date();
                localStartOfDay.setHours(0, 0, 0, 0);
                const reportsRes = await fetch(`/api/reports/today?start=${localStartOfDay.getTime()}`);
                if (reportsRes.ok) {
                    state.salesHistory = await reportsRes.json();
                }
            }

        } catch (e) {
            databaseSyncAvailable = false;
            console.warn("Failed to reach server. Falling back to offline/local storage mode.", e);
        }
    }

    if (!databaseSyncAvailable) {
        let localData = null;
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            localData = raw ? JSON.parse(raw) : null;
        } catch (e) {
            console.error("Failed to read offline state from localStorage:", e);
        }

        if (localData) {
            state.menu = Array.isArray(localData.menu) && localData.menu.length
                ? localData.menu
                : JSON.parse(JSON.stringify(DEFAULT_MENU));
            state.activeOrders = Array.isArray(localData.activeOrders) ? localData.activeOrders : [];
            state.salesHistory = Array.isArray(localData.salesHistory) ? localData.salesHistory : [];
            state.orderIdCounter = localData.orderIdCounter || 1001;
            state.menuLayout = localData.menuLayout || 'grid';
        } else {
            resetToDefaults();
            return;
        }
    }

    restoreTransientCart();

    state.menu.forEach(item => {
        if (state.portionSelections[item.id] === undefined) {
            state.portionSelections[item.id] = 'regular';
        }
    });
}

function resetToDefaults() {
    state.menu = JSON.parse(JSON.stringify(DEFAULT_MENU));
    state.cart = [];
    state.discount = { type: 'percent', value: 0 };
    state.splitGuests = null;
    state.activeOrders = [];
    state.salesHistory = [];
    state.orderIdCounter = 1001;
    state.menuLayout = 'grid';
    
    state.menu.forEach(item => {
        state.portionSelections[item.id] = 'regular';
    });

    saveState();
}

// -----------------------------------------
// 4. DATE AND TIME TICKER
// -----------------------------------------
function startClock() {
    const dateEl = document.getElementById('header-date');
    const timeEl = document.getElementById('header-time');
    const rDateEl = document.getElementById('r-date');
    const rTimeEl = document.getElementById('r-time');
    
    function tick() {
        const now = new Date();
        
        // Date formatting: e.g. "May 31, 2026"
        const optionsDate = { month: 'short', day: 'numeric', year: 'numeric' };
        const dateStr = now.toLocaleDateString('en-US', optionsDate);
        
        // Time formatting: e.g. "05:00:23 AM"
        let hours = now.getHours();
        const minutes = String(now.getMinutes()).padStart(2, '0');
        const seconds = String(now.getSeconds()).padStart(2, '0');
        const ampm = hours >= 12 ? 'PM' : 'AM';
        hours = hours % 12;
        hours = hours ? hours : 12; // hour 0 should be 12
        const timeStr = `${String(hours).padStart(2, '0')}:${minutes}:${seconds} ${ampm}`;
        const timeStrShort = `${String(hours).padStart(2, '0')}:${minutes} ${ampm}`;

        if (dateEl) dateEl.textContent = dateStr;
        if (timeEl) timeEl.textContent = timeStr;
        
        // Static time stamp defaults for receipt modals if open
        if (rDateEl) rDateEl.textContent = dateStr;
        if (rTimeEl) rTimeEl.textContent = timeStrShort;
    }
    
    tick();
    setInterval(tick, 1000);
}

function syncViewportInsets() {
    const viewport = window.visualViewport;
    const bottomInset = viewport
        ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
        : 0;

    document.documentElement.style.setProperty('--viewport-bottom-inset', `${Math.round(bottomInset)}px`);
}

// -----------------------------------------
// 5. RENDER FUNCTIONS
// -----------------------------------------

// Tab Navigation Toggler
function switchTab(tabId) {
    state.currentTab = tabId;
    
    // Toggle active state classes on pages
    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.remove('active');
    });
    const activeTab = document.getElementById(tabId);
    if (activeTab) activeTab.classList.add('active');

    // Toggle active classes on nav tabs
    document.querySelectorAll('.nav-item').forEach(nav => {
        nav.classList.remove('active');
        if (nav.getAttribute('data-tab') === tabId) {
            nav.classList.add('active');
        }
    });

    // Render corresponding screens
    if (tabId === 'tab-pos') {
        renderMenu();
        renderCart();
    } else if (tabId === 'tab-orders') {
        renderActiveOrders();
    } else if (tabId === 'tab-reports') {
        renderReports();
    } else if (tabId === 'tab-menu-settings') {
        renderMenuManagement();
    }
    
    // Close mobile cart drawer on navigation
    document.getElementById('cart-panel').classList.remove('active');
}

// Render Menu Section
function renderMenu() {
    const grid = document.getElementById('menu-items-grid');
    const tabs = document.getElementById('category-tabs');
    if (!grid) return;

    // Apply layout class
    if (state.menuLayout === 'list') {
        grid.classList.add('list-view');
        const gridIcon = document.getElementById('view-icon-grid');
        const listIcon = document.getElementById('view-icon-list');
        if (gridIcon) gridIcon.style.display = 'none';
        if (listIcon) listIcon.style.display = 'block';
    } else {
        grid.classList.remove('list-view');
        const gridIcon = document.getElementById('view-icon-grid');
        const listIcon = document.getElementById('view-icon-list');
        if (gridIcon) gridIcon.style.display = 'block';
        if (listIcon) listIcon.style.display = 'none';
    }

    // Get unique categories list
    const categories = ['All', ...new Set(state.menu.map(item => item.category))];
    
    // Render Category tabs
    tabs.innerHTML = categories.map(cat => `
        <button class="category-btn ${state.selectedCategory === cat ? 'active' : ''}" 
                data-category="${cat}"
                onclick="setMenuCategory('${cat}')">
            ${cat}
        </button>
    `).join('');

    // Filter menu based on selection & search
    const filteredMenu = state.menu.filter(item => {
        const matchesCategory = state.selectedCategory === 'All' || item.category === state.selectedCategory;
        const matchesSearch = item.name.toLowerCase().includes(state.searchText.toLowerCase()) ||
                              item.nameSi.includes(state.searchText) ||
                              item.category.toLowerCase().includes(state.searchText.toLowerCase());
        return matchesCategory && matchesSearch;
    });

    if (filteredMenu.length === 0) {
        grid.innerHTML = `
            <div class="empty-cart-state" style="grid-column: 1 / -1; padding: 40px 0;">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"></circle><line x1="8" y1="12" x2="16" y2="12"></line></svg>
                <p>No dishes found</p>
                <span>Try clearing the search or category filter.</span>
            </div>
        `;
        return;
    }

    grid.innerHTML = filteredMenu.map(item => {
        const currentPortion = state.portionSelections[item.id] || 'regular';
        const displayPrice = (currentPortion === 'large' && item.priceLarge) ? item.priceLarge : item.price;
        const hasLarge = item.priceLarge !== null && item.priceLarge !== undefined;
        
        return `
            <div class="menu-card ${item.status === 'out-of-stock' ? 'out-of-stock' : ''}" data-category="${item.category}" onclick="handleMenuCardClick(event, ${item.id})">
                <div class="menu-card-header">
                    <span class="menu-card-cat">${item.category}</span>
                    ${hasLarge ? `
                        <div class="portion-toggle" onclick="event.stopPropagation()">
                            <button class="portion-btn ${currentPortion === 'regular' ? 'active' : ''}" 
                                    onclick="setPortionSelection(${item.id}, 'regular')">R</button>
                            <button class="portion-btn ${currentPortion === 'large' ? 'active' : ''}" 
                                    onclick="setPortionSelection(${item.id}, 'large')">L</button>
                        </div>
                    ` : ''}
                </div>
                <div>
                    <h4 class="menu-card-title">${item.name}</h4>
                    <span class="menu-card-si">${item.nameSi}</span>
                    <p class="menu-card-desc">${item.description || ''}</p>
                </div>
                <div class="menu-card-footer">
                    <div class="menu-card-price-container">
                        <span class="menu-card-price">Rs. ${displayPrice.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                    </div>
                    <button class="add-to-cart-btn" onclick="addToCart(event, ${item.id})">+</button>
                </div>
            </div>
        `;
    }).join('');
}

// Render Cart Panel
function renderCart() {
    const list = document.getElementById('cart-items-list');
    if (!list) return;

    const subtotalEl = document.getElementById('summary-subtotal');
    const serviceEl = document.getElementById('summary-service-charge');
    const serviceRow = document.getElementById('summary-service-row');
    const taxEl = document.getElementById('summary-tax');
    const discountEl = document.getElementById('summary-discount');
    const discountRow = document.getElementById('summary-discount-row');
    const discountRateEl = document.getElementById('discount-rate-display');
    const totalEl = document.getElementById('summary-total');
    const badgeEl = document.getElementById('mobile-cart-badge');
    const mobileTotalEl = document.getElementById('mobile-cart-total');
    const splitInfoBox = document.getElementById('split-info-box');
    
    // If order type is not Dine-In, hide table selection
    const orderType = document.getElementById('order-type').value;
    const tableSelectGroup = document.getElementById('table-select-group');
    if (orderType === 'dine-in') {
        tableSelectGroup.style.display = 'flex';
    } else {
        tableSelectGroup.style.display = 'none';
    }

    if (state.cart.length === 0) {
        list.innerHTML = `
            <div class="empty-cart-state">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"></circle><circle cx="20" cy="21" r="1"></circle><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"></path></svg>
                <p>Cart is empty</p>
                <span>Select items from the menu to start billing.</span>
            </div>
        `;
        subtotalEl.textContent = "Rs. 0.00";
        serviceEl.textContent = "Rs. 0.00";
        taxEl.textContent = "Rs. 0.00";
        discountRow.style.display = "none";
        totalEl.textContent = "Rs. 0.00";
        
        badgeEl.textContent = "0";
        mobileTotalEl.textContent = "Rs. 0.00";
        splitInfoBox.style.display = "none";
        return;
    }

    // Render items list
    list.innerHTML = state.cart.map(item => {
        const itemTotal = item.price * item.quantity;
        return `
            <div class="cart-item">
                <div class="cart-item-header">
                    <div>
                        <span class="cart-item-title">${item.name}</span>
                        <span class="cart-item-portion">${item.portion === 'large' ? 'Large' : 'Reg'}</span>
                    </div>
                    <span class="cart-item-price">Rs. ${itemTotal.toLocaleString('en-US', {minimumFractionDigits: 2})}</span>
                </div>
                <div class="cart-item-controls">
                    <input type="text" class="cart-item-notes" 
                           placeholder="Add kitchen note..." 
                           value="${item.notes || ''}" 
                           onblur="updateItemNotes('${item.id}', this.value)"
                           onkeydown="if(event.key==='Enter') this.blur()">
                    <div class="quantity-adjuster">
                        <button class="qty-btn" onclick="adjustQty('${item.id}', -1)">-</button>
                        <span class="qty-val">${item.quantity}</span>
                        <button class="qty-btn" onclick="adjustQty('${item.id}', 1)">+</button>
                    </div>
                </div>
            </div>
        `;
    }).join('');

    // Calculations
    const subtotal = state.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    
    // Service charge (10% - Dine-in only)
    const serviceCharge = orderType === 'dine-in' ? (subtotal * 0.1) : 0;
    if (orderType === 'dine-in') {
        serviceRow.style.display = 'flex';
    } else {
        serviceRow.style.display = 'none';
    }

    // Government Tax (VAT 8%)
    const tax = subtotal * 0.08;

    // Discount
    let discountAmount = 0;
    if (state.discount.value > 0) {
        discountRow.style.display = "flex";
        if (state.discount.type === 'percent') {
            discountAmount = subtotal * (state.discount.value / 100);
            discountRateEl.textContent = `${state.discount.value}%`;
        } else {
            discountAmount = state.discount.value;
            discountRateEl.textContent = "Fixed";
        }
    } else {
        discountRow.style.display = "none";
    }

    const total = Math.max(0, (subtotal + serviceCharge + tax) - discountAmount);

    // Update summary UI
    subtotalEl.textContent = `Rs. ${subtotal.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
    serviceEl.textContent = `Rs. ${serviceCharge.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
    taxEl.textContent = `Rs. ${tax.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
    discountEl.textContent = `-Rs. ${discountAmount.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
    totalEl.textContent = `Rs. ${total.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
    
    // Mobile badge elements
    const totalItemsCount = state.cart.reduce((sum, item) => sum + item.quantity, 0);
    badgeEl.textContent = totalItemsCount;
    mobileTotalEl.textContent = `Rs. ${total.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;

    // Split Bill computations
    if (state.splitGuests && state.splitGuests >= 2) {
        splitInfoBox.style.display = "flex";
        document.getElementById('split-count-display').textContent = state.splitGuests;
        const splitAmount = total / state.splitGuests;
        document.getElementById('split-amount-display').textContent = `Rs. ${splitAmount.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
    } else {
        splitInfoBox.style.display = "none";
    }
    saveTransientCart();
}

// Render Active Orders / Kitchen Queue
let activeOrderFilter = 'all';
function renderActiveOrders() {
    const grid = document.getElementById('active-orders-grid');
    const badge = document.getElementById('nav-orders-badge');
    const activeTablesBadge = document.getElementById('active-tables-badge');
    if (!grid) return;

    // Count dine-in active tables
    const activeTablesCount = state.activeOrders.filter(o => o.type === 'dine-in' && o.status !== 'completed').length;
    if (activeTablesBadge) {
        activeTablesBadge.textContent = `${activeTablesCount} Table${activeTablesCount === 1 ? '' : 's'} Active`;
    }

    // Badge on navbar for active alerts count
    const kitchenAlertsCount = state.activeOrders.filter(o => o.status === 'kitchen' || o.status === 'ready').length;
    if (badge) {
        if (kitchenAlertsCount > 0) {
            badge.textContent = kitchenAlertsCount;
            badge.style.display = 'flex';
        } else {
            badge.style.display = 'none';
        }
    }

    // Filter criteria
    const filteredOrders = state.activeOrders.filter(order => {
        if (activeOrderFilter === 'all') return true;
        if (activeOrderFilter === 'kitchen') return order.status === 'kitchen';
        if (activeOrderFilter === 'ready') return order.status === 'ready';
        if (activeOrderFilter === 'pending-payment') return order.status === 'pending-payment';
        return true;
    });

    if (filteredOrders.length === 0) {
        grid.innerHTML = `
            <div class="empty-cart-state" style="grid-column: 1 / -1; padding: 50px 0;">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="64" height="64" fill="none" stroke="currentColor" stroke-width="1"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                <p>No orders in queue</p>
                <span>Send orders from POS to populate the kitchen dashboard.</span>
            </div>
        `;
        return;
    }

    // Generate grid items HTML
    grid.innerHTML = filteredOrders.map(order => {
        let statusTitle = "In Kitchen";
        if (order.status === 'ready') statusTitle = "Ready to Serve";
        if (order.status === 'pending-payment') statusTitle = "Pending Bill Settle";

        const itemsSummary = order.items.map(item => `
            <li class="order-card-item">
                <span class="order-card-item-qty">${item.quantity}x</span>
                <span class="order-card-item-name">${item.name} <span class="order-card-item-portion">(${item.portion === 'large' ? 'L' : 'R'})</span></span>
                ${item.notes ? `<small class="order-card-item-notes">• ${item.notes}</small>` : ''}
            </li>
        `).join('');

        let actionButtons = '';
        if (order.status === 'kitchen') {
            actionButtons = `
                <button class="btn btn-small btn-warning order-action-btn" onclick="setOrderStatus(${order.id}, 'ready')">Food Ready</button>
            `;
        } else if (order.status === 'ready') {
            actionButtons = `
                <button class="btn btn-small btn-success order-action-btn" onclick="setOrderStatus(${order.id}, 'pending-payment')">Served</button>
            `;
        } else if (order.status === 'pending-payment') {
            actionButtons = `
                <button class="btn btn-small btn-success order-action-btn" onclick="triggerCheckoutForOrder(${order.id})">Collect Pay</button>
            `;
        }

        return `
            <div class="order-card">
                <div class="order-card-header ${order.status}">
                    <span class="order-card-spot">${order.spot}</span>
                    <span class="order-card-status status-${order.status}">${statusTitle}</span>
                </div>
                <div class="order-card-body">
                    <div class="order-meta-info">
                        <span>ID: ${order.billId}</span>
                        <span>${order.time}</span>
                    </div>
                    <ul class="order-card-items">
                        ${itemsSummary}
                    </ul>
                </div>
                <div class="order-card-footer">
                    <div class="order-card-total">
                        <label>Total Bill</label>
                        <span>Rs. ${order.total.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</span>
                    </div>
                    <div class="order-card-actions">
                        <button class="btn btn-icon btn-secondary-outline btn-small" onclick="viewReceipt(${order.id}, false)" title="View Slip">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>
                        </button>
                        ${actionButtons}
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// Render Sales and reports dashboard
function renderReports() {
    const revenueEl = document.getElementById('kpi-total-revenue');
    const countEl = document.getElementById('kpi-orders-count');
    const avgEl = document.getElementById('kpi-avg-bill');
    const logBody = document.getElementById('transaction-log-body');
    const popularContainer = document.getElementById('popular-items-container');

    if (!revenueEl) return;

    // Filter for today's orders (sales history stores items finalized today)
    const today = new Date().toDateString();
    const todaySales = state.salesHistory.filter(tx => new Date(tx.timestamp).toDateString() === today);

    // Compute KPI calculations
    const totalRev = todaySales.reduce((sum, tx) => sum + tx.total, 0);
    const countSales = todaySales.length;
    const avgBill = countSales > 0 ? (totalRev / countSales) : 0;

    revenueEl.textContent = `Rs. ${totalRev.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
    countEl.textContent = countSales;
    avgEl.textContent = `Rs. ${avgBill.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;

    // Render dynamic SVG chart
    renderHourlySalesChart(todaySales);

    // Calculate Popular items
    const dishCounts = {};
    todaySales.forEach(order => {
        order.items.forEach(item => {
            const key = `${item.name} (${item.portion === 'large' ? 'L' : 'R'})`;
            dishCounts[key] = (dishCounts[key] || 0) + item.quantity;
        });
    });

    // Sort popular items
    const sortedDishes = Object.entries(dishCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5); // top 5

    const maxCount = sortedDishes.length > 0 ? Math.max(...sortedDishes.map(d => d[1])) : 1;

    if (sortedDishes.length === 0) {
        popularContainer.innerHTML = `<span style="font-size: 0.8rem; color: var(--text-muted); font-style: italic;">No items sold today yet.</span>`;
    } else {
        popularContainer.innerHTML = sortedDishes.map(([name, qty]) => {
            const percentageWidth = (qty / maxCount) * 100;
            return `
                <div class="popular-item-row">
                    <span class="pop-item-name">${name}</span>
                    <div class="pop-item-bar-container">
                        <div class="pop-item-bar" style="width: ${percentageWidth}%;"></div>
                    </div>
                    <span class="pop-item-count">${qty} sold</span>
                </div>
            `;
        }).join('');
    }

    // Render Transaction logs list
    if (todaySales.length === 0) {
        logBody.innerHTML = `
            <tr>
                <td colspan="7" align="center" style="color: var(--text-muted); font-style: italic; padding: 24px 0;">
                    No transactions billed today.
                </td>
            </tr>
        `;
        return;
    }

    // Generate log records rows
    logBody.innerHTML = todaySales.map(tx => {
        const itemsSummary = tx.items.map(item => `${item.quantity}x ${item.name} (${item.portion === 'large' ? 'L' : 'R'})`).join(', ');
        
        // Split timestamp into readable clock time
        const clockTime = new Date(tx.timestamp).toLocaleTimeString('en-US', {hour: '2-digit', minute:'2-digit'});

        return `
            <tr>
                <td><strong>${tx.billId}</strong></td>
                <td>${clockTime}</td>
                <td>${tx.spot}</td>
                <td><div class="tx-items-cell" title="${itemsSummary}">${itemsSummary}</div></td>
                <td><strong>Rs. ${tx.total.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}</strong></td>
                <td><span class="payment-badge ${tx.paymentMethod}">${tx.paymentMethod}</span></td>
                <td>
                    <button class="btn btn-secondary-outline btn-small" onclick="viewReceiptFromLog('${tx.billId}')">View</button>
                </td>
            </tr>
        `;
    }).reverse().join(''); // Show latest transaction first
}

// Generate the Hourly Sales Trend SVG Chart dynamically
function renderHourlySalesChart(todaySales) {
    const wrapper = document.getElementById('sales-chart-wrapper');
    if (!wrapper) return;

    // Define 2-hour bracket arrays from 8 AM to 10 PM
    const hoursBuckets = [
        { label: '8AM', start: 8, end: 10, total: 0 },
        { label: '10AM', start: 10, end: 12, total: 0 },
        { label: '12PM', start: 12, end: 14, total: 0 },
        { label: '2PM', start: 14, end: 16, total: 0 },
        { label: '4PM', start: 16, end: 18, total: 0 },
        { label: '6PM', start: 18, end: 20, total: 0 },
        { label: '8PM', start: 20, end: 22, total: 0 },
        { label: '10PM', start: 22, end: 24, total: 0 }
    ];

    // Distribute sales into buckets
    todaySales.forEach(tx => {
        const hour = new Date(tx.timestamp).getHours();
        const bucket = hoursBuckets.find(b => hour >= b.start && hour < b.end);
        if (bucket) {
            bucket.total += tx.total;
        }
    });

    const maxSales = Math.max(...hoursBuckets.map(b => b.total), 5000); // minimum scale peak at Rs. 5000

    // Dimensions of SVG canvas
    const width = 450;
    const height = 180;
    const padding = { top: 15, right: 20, bottom: 25, left: 45 };

    const graphWidth = width - padding.left - padding.right;
    const graphHeight = height - padding.top - padding.bottom;

    // Compute coordinate points mapping
    const points = hoursBuckets.map((bucket, index) => {
        const x = padding.left + (index / (hoursBuckets.length - 1)) * graphWidth;
        const y = padding.top + graphHeight - (bucket.total / maxSales) * graphHeight;
        return { x, y, label: bucket.label, total: bucket.total };
    });

    // Create polyline path string
    const pathStr = points.map(p => `${p.x},${p.y}`).join(' ');
    
    // Create fill path (under chart line)
    const fillStr = `${points[0].x},${padding.top + graphHeight} ` + pathStr + ` ${points[points.length - 1].x},${padding.top + graphHeight}`;

    // Draw Grid Lines (Y-Axis ticks)
    const ticksCount = 4;
    let gridLinesHTML = '';
    for (let i = 0; i <= ticksCount; i++) {
        const val = (maxSales / ticksCount) * i;
        const y = padding.top + graphHeight - (i / ticksCount) * graphHeight;
        
        // horizontal line
        gridLinesHTML += `
            <line class="chart-grid" x1="${padding.left}" y1="${y}" x2="${width - padding.right}" y2="${y}" />
            <text class="chart-label" x="${padding.left - 8}" y="${y + 3}" text-anchor="end">Rs. ${val >= 1000 ? (val/1000).toFixed(1)+'K' : val}</text>
        `;
    }

    // Draw grid lines (X-Axis ticks)
    let xLabelsHTML = '';
    points.forEach(p => {
        xLabelsHTML += `
            <line class="chart-grid" x1="${p.x}" y1="${padding.top}" x2="${p.x}" y2="${padding.top + graphHeight}" />
            <text class="chart-label" x="${p.x}" y="${padding.top + graphHeight + 16}" text-anchor="middle">${p.label}</text>
        `;
    });

    // Plot markers HTML
    const markersHTML = points.map(p => `
        <circle class="chart-point" cx="${p.x}" cy="${p.y}" r="4" 
                onclick="alert('${p.label} Sales: Rs. ${p.total.toLocaleString()}')" />
    `).join('');

    wrapper.innerHTML = `
        <svg class="chart-svg" viewBox="0 0 ${width} ${height}">
            <defs>
                <linearGradient id="chart-gradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="var(--accent-orange)" stop-opacity="0.4"/>
                    <stop offset="100%" stop-color="var(--accent-orange)" stop-opacity="0"/>
                </linearGradient>
            </defs>
            
            <!-- Grid Lines and labels -->
            ${gridLinesHTML}
            ${xLabelsHTML}
            
            <!-- Filled area -->
            <polygon class="chart-area" points="${fillStr}" />
            
            <!-- Line Path -->
            <polyline class="chart-line" points="${pathStr}" />
            
            <!-- Points/Markers -->
            ${markersHTML}
        </svg>
    `;
}

// Render Menu Management Settings Tab
function renderMenuManagement() {
    const container = document.getElementById('settings-menu-container');
    if (!container) return;

    // Group menu items by category for cleaner display
    const categories = [...new Set(state.menu.map(item => item.category))];

    container.innerHTML = categories.map(cat => {
        const catItems = state.menu.filter(item => item.category === cat);
        const listHTML = catItems.map(item => {
            const hasLarge = item.priceLarge !== null && item.priceLarge !== undefined;
            const priceDisplay = hasLarge ? `Rs. ${item.price} (L: Rs. ${item.priceLarge})` : `Rs. ${item.price}`;
            const inStock = item.status === 'available';

            return `
                <div class="settings-menu-item">
                    <div class="settings-item-info">
                        <span class="settings-item-name">${item.name} <span>${item.nameSi || ''}</span></span>
                        <span class="settings-item-meta">
                            Price: <strong class="settings-item-price">${priceDisplay}</strong>
                        </span>
                    </div>
                    <div class="settings-item-actions">
                        <button class="btn-toggle-stock ${inStock ? 'instock' : 'outofstock'}" 
                                onclick="toggleItemStock(${item.id})">
                            ${inStock ? 'In Stock' : 'Out of Stock'}
                        </button>
                        <button class="settings-action-icon-btn" onclick="editMenuItem(${item.id})" title="Edit Item">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                        </button>
                        <button class="settings-action-icon-btn delete-btn" onclick="deleteMenuItem(${item.id})" title="Delete Item">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                        </button>
                    </div>
                </div>
            `;
        }).join('');

        return `
            <div style="margin-bottom: 16px;">
                <h4 style="margin-bottom: 8px; font-size: 0.85rem; text-transform: uppercase; color: var(--accent-orange); letter-spacing: 0.05em;">${cat}</h4>
                <div style="display: flex; flex-direction: column; gap: 8px;">
                    ${listHTML}
                </div>
            </div>
        `;
    }).join('');
}

// -----------------------------------------
// 6. POS ACTION CONTROLLER LOGIC
// -----------------------------------------

// Category select filter
window.setMenuCategory = function(cat) {
    state.selectedCategory = cat;
    renderMenu();
};

// Portion selection switcher (Regular vs Large)
window.setPortionSelection = function(itemId, portion) {
    state.portionSelections[itemId] = portion;
    renderMenu();
};

// Add to Cart Controller
window.addToCart = function(event, itemId) {
    if (event) event.stopPropagation(); // prevent card click bubble if button clicked
    
    const menuItem = state.menu.find(item => item.id === itemId);
    if (!menuItem || menuItem.status === 'out-of-stock') return;

    const selectedPortion = state.portionSelections[itemId] || 'regular';
    const price = (selectedPortion === 'large' && menuItem.priceLarge) ? menuItem.priceLarge : menuItem.price;
    const cartItemId = `${itemId}_${selectedPortion}`;

    const existingCartItem = state.cart.find(item => item.id === cartItemId);
    
    if (existingCartItem) {
        existingCartItem.quantity += 1;
    } else {
        state.cart.push({
            id: cartItemId,
            menuId: itemId,
            name: menuItem.name,
            nameSi: menuItem.nameSi,
            portion: selectedPortion,
            price: price,
            quantity: 1,
            notes: ''
        });
    }

    renderCart();
    saveState();
};

// Handle entire card click (adds default portion to cart)
window.handleMenuCardClick = function(event, itemId) {
    // Only trigger if add button wasn't clicked
    if (!event.target.classList.contains('portion-btn') && !event.target.classList.contains('add-to-cart-btn')) {
        addToCart(event, itemId);
    }
};

// Adjust Cart Qty
window.adjustQty = function(cartItemId, amount) {
    const item = state.cart.find(i => i.id === cartItemId);
    if (!item) return;

    item.quantity += amount;
    if (item.quantity <= 0) {
        state.cart = state.cart.filter(i => i.id !== cartItemId);
    }
    
    renderCart();
    saveState();
};

// Update custom cook instructions
window.updateItemNotes = function(cartItemId, noteText) {
    const item = state.cart.find(i => i.id === cartItemId);
    if (item) {
        item.notes = noteText;
        saveState();
    }
};

// Clear active POS bill state
function clearCurrentCart() {
    state.cart = [];
    state.discount = { type: 'percent', value: 0 };
    state.splitGuests = null;
    clearTransientCart();
    renderCart();
    saveState();
}

// -----------------------------------------
// 7. ACTIVE KITCHEN ORDER HANDLING
// -----------------------------------------

// Send Order to Kitchen (Hold order / create active record)
async function sendOrderToKitchen() {
    if (state.cart.length === 0) {
        alert("Please add items to the cart before sending to kitchen.");
        return;
    }

    const orderType = document.getElementById('order-type').value;
    const tableNum = document.getElementById('table-number').value;
    const custName = document.getElementById('customer-name').value.trim();

    const subtotal = state.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const serviceCharge = orderType === 'dine-in' ? (subtotal * 0.1) : 0;
    const tax = subtotal * 0.08;
    
    let discountAmount = 0;
    if (state.discount.value > 0) {
        if (state.discount.type === 'percent') {
            discountAmount = subtotal * (state.discount.value / 100);
        } else {
            discountAmount = state.discount.value;
        }
    }
    const total = Math.max(0, (subtotal + serviceCharge + tax) - discountAmount);

    const now = new Date();
    const clockTime = now.toLocaleTimeString('en-US', {hour: '2-digit', minute:'2-digit'});
    const dateStr = now.toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'});

    const orderRecord = {
        customer: custName,
        type: orderType,
        spot: orderType === 'dine-in' ? tableNum : (orderType === 'takeaway' ? "Takeaway" : "Delivery"),
        items: JSON.parse(JSON.stringify(state.cart)),
        subtotal: subtotal,
        serviceCharge: serviceCharge,
        tax: tax,
        discountAmount: discountAmount,
        discount: JSON.parse(JSON.stringify(state.discount)),
        splitGuests: state.splitGuests,
        total: total,
        status: 'kitchen'
    };

    if (databaseSyncAvailable) {
        try {
            const response = await fetch('/api/orders', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(orderRecord)
            });
            if (response.status === 401) {
                showLoginScreen('Your session expired. Sign in again.');
                return;
            }
            if (response.ok) {
                clearCurrentCart();
                const custNameInput = document.getElementById('customer-name');
                if (custNameInput) custNameInput.value = '';
                
                const ordersRes = await fetch('/api/orders');
                if (ordersRes.ok) {
                    state.activeOrders = await ordersRes.json();
                }
                renderActiveOrders();
                switchTab('tab-orders');
            } else {
                throw new Error("Failed to save order to database.");
            }
        } catch (err) {
            console.error(err);
            alert("Failed to submit order to server. The system will fall back to local storage.");
        }
    } else {
        const offlineId = Date.now();
        const offlineOrder = {
            id: offlineId,
            billId: `ORD-${state.orderIdCounter++}`,
            time: clockTime,
            date: dateStr,
            timestamp: offlineId,
            ...orderRecord,
            paymentMethod: null
        };
        state.activeOrders.push(offlineOrder);
        clearCurrentCart();
        const custNameInput = document.getElementById('customer-name');
        if (custNameInput) custNameInput.value = '';
        saveState();
        renderActiveOrders();
        switchTab('tab-orders');
    }
}

window.setOrderStatus = async function(orderId, newStatus) {
    const order = state.activeOrders.find(o => o.id === orderId);
    if (!order) return;

    if (databaseSyncAvailable) {
        try {
            const response = await fetch(`/api/orders/${orderId}/status`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: newStatus })
            });
            if (response.status === 401) {
                showLoginScreen('Your session expired. Sign in again.');
                return;
            }
            if (response.ok) {
                order.status = newStatus;
                renderActiveOrders();
            } else {
                throw new Error("Failed to update status on server.");
            }
        } catch (err) {
            console.error(err);
            alert("Failed to update order status on server.");
        }
    } else {
        order.status = newStatus;
        renderActiveOrders();
        saveState();
    }
};

// -----------------------------------------
// 8. PAYMENT & BILL SETTLE CHECKS
// -----------------------------------------

let activeCheckoutOrderId = null; // keeps track of if checking out a held active order, or checking out directly from POS

// Collect pay click handler
function startCheckoutDirect() {
    if (state.cart.length === 0) {
        alert("Cart is empty.");
        return;
    }
    
    activeCheckoutOrderId = null; // direct POS checkout
    
    // Compile totals
    const orderType = document.getElementById('order-type').value;
    const subtotal = state.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const serviceCharge = orderType === 'dine-in' ? (subtotal * 0.1) : 0;
    const tax = subtotal * 0.08;
    
    let discountAmount = 0;
    if (state.discount.value > 0) {
        if (state.discount.type === 'percent') {
            discountAmount = subtotal * (state.discount.value / 100);
        } else {
            discountAmount = state.discount.value;
        }
    }
    const total = Math.max(0, (subtotal + serviceCharge + tax) - discountAmount);

    openCheckoutModal(total);
}

// Trigger checkout from Held order card button
window.triggerCheckoutForOrder = function(orderId) {
    const order = state.activeOrders.find(o => o.id === orderId);
    if (order) {
        activeCheckoutOrderId = orderId;
        openCheckoutModal(order.total);
    }
};

function openCheckoutModal(amount) {
    document.getElementById('checkout-bill-total').textContent = `Rs. ${amount.toLocaleString('en-US', {minimumFractionDigits:2, maximumFractionDigits: 2})}`;
    
    // Setup tender elements
    const cashRecInput = document.getElementById('cash-received');
    cashRecInput.value = '';
    document.getElementById('cash-change-due').textContent = "Rs. 0.00";
    
    // Setup cash preset shortcuts based on total rounded values
    setupCashPresets(amount);
    
    // Default method Cash
    setPaymentMethod('Cash');

    document.getElementById('checkout-modal').classList.add('active');
}

function setupCashPresets(amount) {
    const container = document.getElementById('quick-cash-container');
    if (!container) return;

    // Generate smart rounding presets (e.g. Next 100, 500, 1000, 5000 notes)
    const baseVal = Math.ceil(amount / 10) * 10;
    const presets = new Set();
    presets.add(baseVal); // Exact round

    // Next 100, 500, 1000
    const denominations = [100, 500, 1000, 5000];
    denominations.forEach(d => {
        const nextDenom = Math.ceil(amount / d) * d;
        if (nextDenom > amount && nextDenom <= amount + 10000) {
            presets.add(nextDenom);
        }
    });
    
    // Ensure standard cash units are present
    const cashOptions = Array.from(presets).sort((a,b)=>a-b).slice(0, 4);

    container.innerHTML = cashOptions.map(opt => `
        <button class="quick-cash-btn" onclick="applyCashTenderPreset(${opt})">Rs. ${opt.toLocaleString()}</button>
    `).join('');
}

window.applyCashTenderPreset = function(value) {
    const cashRecInput = document.getElementById('cash-received');
    cashRecInput.value = value;
    calculateCashChange();
};

let currentPaymentMethod = 'Cash';
function setPaymentMethod(method) {
    currentPaymentMethod = method;
    
    // Toggle active styles on payment choice buttons
    document.querySelectorAll('.payment-method-btn').forEach(btn => {
        btn.classList.remove('active');
        if (btn.getAttribute('data-method') === method) {
            btn.classList.add('active');
        }
    });

    // Hide/Show Tender sections if not cash
    const cashSec = document.getElementById('cash-tendered-section');
    if (method === 'Cash') {
        cashSec.style.display = 'block';
    } else {
        cashSec.style.display = 'none';
    }
}

function calculateCashChange() {
    const totalStr = document.getElementById('checkout-bill-total').textContent.replace('Rs. ', '').replace(/,/g, '');
    const billTotal = parseFloat(totalStr) || 0;
    const cashReceived = parseFloat(document.getElementById('cash-received').value) || 0;
    
    const change = Math.max(0, cashReceived - billTotal);
    document.getElementById('cash-change-due').textContent = `Rs. ${change.toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2})}`;
}

// Finalize settlement click handler
async function finalizePayment() {
    const totalStr = document.getElementById('checkout-bill-total').textContent.replace('Rs. ', '').replace(/,/g, '');
    const billTotal = parseFloat(totalStr) || 0;
    
    let cashReceived = billTotal;
    let balanceChange = 0;
    
    if (currentPaymentMethod === 'Cash') {
        const tenderVal = parseFloat(document.getElementById('cash-received').value);
        if (isNaN(tenderVal) || tenderVal < billTotal) {
            alert("Tendered cash must be greater than or equal to bill total amount.");
            return;
        }
        cashReceived = tenderVal;
        balanceChange = cashReceived - billTotal;
    }

    let finalOrder = null;

    if (databaseSyncAvailable) {
        try {
            if (activeCheckoutOrderId !== null) {
                // Checking out an already held kitchen order
                const order = state.activeOrders.find(o => o.id === activeCheckoutOrderId);
                if (order) {
                    const response = await fetch(`/api/orders/${activeCheckoutOrderId}/status`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            status: 'completed',
                            paymentMethod: currentPaymentMethod,
                            cashReceived: cashReceived,
                            balanceChange: balanceChange
                        })
                    });
                    if (response.status === 401) {
                        showLoginScreen('Your session expired. Sign in again.');
                        return;
                    }
                    if (response.ok) {
                        order.status = 'completed';
                        order.paymentMethod = currentPaymentMethod;
                        order.cashReceived = cashReceived;
                        order.balanceChange = balanceChange;
                        order.timestamp = Date.now();
                        
                        state.salesHistory.push(order);
                        state.activeOrders = state.activeOrders.filter(o => o.id !== activeCheckoutOrderId);
                        finalOrder = order;
                    } else {
                        throw new Error("Failed to settle order payment on server.");
                    }
                }
            } else {
                // Direct checkout from POS panel
                const orderType = document.getElementById('order-type').value;
                const tableNum = document.getElementById('table-number').value;
                const custName = document.getElementById('customer-name').value.trim();

                const subtotal = state.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
                const serviceCharge = orderType === 'dine-in' ? (subtotal * 0.1) : 0;
                const tax = subtotal * 0.08;
                
                let discountAmount = 0;
                if (state.discount.value > 0) {
                    if (state.discount.type === 'percent') {
                        discountAmount = subtotal * (state.discount.value / 100);
                    } else {
                        discountAmount = state.discount.value;
                    }
                }

                const orderPayload = {
                    customer: custName,
                    type: orderType,
                    spot: orderType === 'dine-in' ? tableNum : (orderType === 'takeaway' ? "Takeaway" : "Delivery"),
                    items: JSON.parse(JSON.stringify(state.cart)),
                    subtotal: subtotal,
                    serviceCharge: serviceCharge,
                    tax: tax,
                    discountAmount: discountAmount,
                    discount: JSON.parse(JSON.stringify(state.discount)),
                    splitGuests: state.splitGuests,
                    total: billTotal,
                    status: 'completed',
                    paymentMethod: currentPaymentMethod,
                    cashReceived: cashReceived,
                    balanceChange: balanceChange
                };

                const response = await fetch('/api/orders', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(orderPayload)
                });
                if (response.status === 401) {
                    showLoginScreen('Your session expired. Sign in again.');
                    return;
                }
                if (response.ok) {
                    const result = await response.json();
                    
                    finalOrder = {
                        id: result.id,
                        billId: result.billId,
                        time: new Date(result.timestamp).toLocaleTimeString('en-US', {hour: '2-digit', minute:'2-digit'}),
                        date: new Date(result.timestamp).toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'}),
                        timestamp: result.timestamp,
                        ...orderPayload
                    };

                    state.salesHistory.push(finalOrder);
                    clearCurrentCart();
                    const custNameInput = document.getElementById('customer-name');
                    if (custNameInput) custNameInput.value = '';
                } else {
                    throw new Error("Failed to create direct checkout order on server.");
                }
            }

            // Sync full state arrays
            const ordersRes = await fetch('/api/orders');
            if (ordersRes.ok) {
                state.activeOrders = await ordersRes.json();
            }
            const localStartOfDay = new Date();
            localStartOfDay.setHours(0, 0, 0, 0);
            const reportsRes = await fetch(`/api/reports/today?start=${localStartOfDay.getTime()}`);
            if (reportsRes.ok) {
                state.salesHistory = await reportsRes.json();
            }

        } catch (err) {
            console.error(err);
            alert("Payment processing failed on server.");
            return;
        }
    } else {
        if (activeCheckoutOrderId !== null) {
            const order = state.activeOrders.find(o => o.id === activeCheckoutOrderId);
            if (order) {
                order.status = 'completed';
                order.paymentMethod = currentPaymentMethod;
                order.cashReceived = cashReceived;
                order.balanceChange = balanceChange;
                order.timestamp = Date.now();
                
                state.salesHistory.push(order);
                state.activeOrders = state.activeOrders.filter(o => o.id !== activeCheckoutOrderId);
                finalOrder = order;
            }
        } else {
            const orderType = document.getElementById('order-type').value;
            const tableNum = document.getElementById('table-number').value;
            const custName = document.getElementById('customer-name').value.trim();

            const subtotal = state.cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
            const serviceCharge = orderType === 'dine-in' ? (subtotal * 0.1) : 0;
            const tax = subtotal * 0.08;
            
            let discountAmount = 0;
            if (state.discount.value > 0) {
                if (state.discount.type === 'percent') {
                    discountAmount = subtotal * (state.discount.value / 100);
                } else {
                    discountAmount = state.discount.value;
                }
            }
            
            const now = new Date();
            const clockTime = now.toLocaleTimeString('en-US', {hour: '2-digit', minute:'2-digit'});
            const dateStr = now.toLocaleDateString('en-US', {month: 'short', day: 'numeric', year: 'numeric'});

            finalOrder = {
                id: Date.now(),
                billId: `ORD-${state.orderIdCounter++}`,
                time: clockTime,
                date: dateStr,
                timestamp: Date.now(),
                customer: custName,
                type: orderType,
                spot: orderType === 'dine-in' ? tableNum : (orderType === 'takeaway' ? "Takeaway" : "Delivery"),
                items: JSON.parse(JSON.stringify(state.cart)),
                subtotal: subtotal,
                serviceCharge: serviceCharge,
                tax: tax,
                discountAmount: discountAmount,
                discount: JSON.parse(JSON.stringify(state.discount)),
                splitGuests: state.splitGuests,
                total: billTotal,
                status: 'completed',
                paymentMethod: currentPaymentMethod,
                cashReceived: cashReceived,
                balanceChange: balanceChange
            };

            state.salesHistory.push(finalOrder);
            clearCurrentCart();
            const custNameInput = document.getElementById('customer-name');
            if (custNameInput) custNameInput.value = '';
        }
        saveState();
    }

    document.getElementById('checkout-modal').classList.remove('active');

    if (finalOrder) {
        showReceiptSlip(finalOrder);
    }

    renderActiveOrders();
    renderReports();
}

// -----------------------------------------
// 9. THERMAL RECEIPT GENERATOR SLIP
// -----------------------------------------

// Trigger receipt preview for active / historical orders
window.viewReceipt = function(orderId, isHistory = false) {
    let order = null;
    if (isHistory) {
        order = state.salesHistory.find(o => o.id === orderId);
    } else {
        order = state.activeOrders.find(o => o.id === orderId);
    }

    if (order) {
        showReceiptSlip(order);
    }
};

window.viewReceiptFromLog = function(billId) {
    const order = state.salesHistory.find(o => o.billId === billId);
    if (order) {
        showReceiptSlip(order);
    }
};

function showReceiptSlip(order) {
    // Populate text details
    document.getElementById('r-date').textContent = order.date;
    document.getElementById('r-time').textContent = order.time;
    document.getElementById('r-bill-id').textContent = `#${order.billId}`;
    
    let spotDetails = order.spot;
    if (order.type === 'dine-in') spotDetails = `Dine-In (${order.spot})`;
    document.getElementById('r-type').textContent = spotDetails;

    // Customer name box
    const custBox = document.getElementById('r-cust-container');
    if (order.customer) {
        document.getElementById('r-customer').textContent = order.customer;
        custBox.style.display = 'block';
    } else {
        custBox.style.display = 'none';
    }

    // Items table rows
    const itemsBody = document.getElementById('r-items-body');
    itemsBody.innerHTML = order.items.map(item => `
        <tr>
            <td align="left">
                ${item.name}
                <span class="receipt-item-details">${item.portion === 'large' ? 'Large portion' : 'Regular portion'}</span>
                ${item.notes ? `<span class="receipt-item-details">*Note: ${item.notes}</span>` : ''}
            </td>
            <td align="center">${item.quantity}</td>
            <td align="right">Rs. ${(item.price * item.quantity).toLocaleString('en-US', {minimumFractionDigits: 2})}</td>
        </tr>
    `).join('');

    // Summary calculations
    document.getElementById('r-subtotal').textContent = `Rs. ${order.subtotal.toLocaleString('en-US', {minimumFractionDigits:2})}`;
    
    // Service Charge display
    const serviceEl = document.getElementById('r-service-row');
    if (order.serviceCharge > 0) {
        document.getElementById('r-service').textContent = `Rs. ${order.serviceCharge.toLocaleString('en-US', {minimumFractionDigits:2})}`;
        serviceEl.style.display = 'flex';
    } else {
        serviceEl.style.display = 'none';
    }

    // Taxes
    document.getElementById('r-tax').textContent = `Rs. ${order.tax.toLocaleString('en-US', {minimumFractionDigits:2})}`;

    // Discounts
    const discountEl = document.getElementById('r-discount-row');
    if (order.discountAmount > 0) {
        document.getElementById('r-discount').textContent = `-Rs. ${order.discountAmount.toLocaleString('en-US', {minimumFractionDigits:2})}`;
        discountEl.style.display = 'flex';
    } else {
        discountEl.style.display = 'none';
    }

    // Grand totals
    document.getElementById('r-total').textContent = `Rs. ${order.total.toLocaleString('en-US', {minimumFractionDigits:2})}`;
    document.getElementById('r-payment-method').textContent = order.paymentMethod || 'Held (Pending Pay)';

    // Cash Change formulas
    const cashCalcs = document.getElementById('r-cash-calculations');
    if (order.paymentMethod === 'Cash' && order.cashReceived !== undefined) {
        document.getElementById('r-cash-received').textContent = `Rs. ${order.cashReceived.toLocaleString('en-US', {minimumFractionDigits:2})}`;
        document.getElementById('r-cash-change').textContent = `Rs. ${order.balanceChange.toLocaleString('en-US', {minimumFractionDigits:2})}`;
        cashCalcs.style.display = 'block';
    } else {
        cashCalcs.style.display = 'none';
    }

    // Split guests
    const splitSummary = document.getElementById('r-split-summary');
    if (order.splitGuests && order.splitGuests >= 2) {
        document.getElementById('r-split-guests').textContent = order.splitGuests;
        const splitAmount = order.total / order.splitGuests;
        document.getElementById('r-split-amount').textContent = `Rs. ${splitAmount.toLocaleString('en-US', {minimumFractionDigits: 2})}`;
        splitSummary.style.display = 'flex';
    } else {
        splitSummary.style.display = 'none';
    }

    // Show modal backdrop
    document.getElementById('receipt-modal').classList.add('active');
}

// -----------------------------------------
// 10. MENU MANAGER CONFIG ACTIONS
// -----------------------------------------

window.toggleItemStock = async function(itemId) {
    const item = state.menu.find(i => i.id === itemId);
    if (!item) return;

    const newStatus = item.status === 'available' ? 'out-of-stock' : 'available';

    if (databaseSyncAvailable) {
        try {
            const response = await fetch(`/api/menu/${itemId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name: item.name,
                    nameSi: item.nameSi,
                    price: item.price,
                    priceLarge: item.priceLarge,
                    category: item.category,
                    description: item.description,
                    status: newStatus
                })
            });
            if (response.status === 401) {
                showLoginScreen('Your session expired. Sign in again.');
                return;
            }
            if (response.ok) {
                item.status = newStatus;
            } else {
                throw new Error("Failed to toggle item availability on server.");
            }
        } catch (err) {
            console.error(err);
            alert("Failed to toggle stock status on server.");
            return;
        }
    } else {
        item.status = newStatus;
        saveState();
    }

    renderMenuManagement();
    renderMenu();
};

window.editMenuItem = function(itemId) {
    const item = state.menu.find(i => i.id === itemId);
    if (!item) return;

    document.getElementById('edit-item-id').value = item.id;
    document.getElementById('menu-item-name').value = item.name;
    document.getElementById('menu-item-name-si').value = item.nameSi || '';
    document.getElementById('menu-item-price').value = item.price;
    document.getElementById('menu-item-price-large').value = item.priceLarge || '';
    document.getElementById('menu-item-category').value = item.category;
    document.getElementById('menu-item-status').value = item.status;
    document.getElementById('menu-item-description').value = item.description || '';

    document.getElementById('form-action-title').textContent = "Edit Menu Dish";
    document.getElementById('save-item-btn').textContent = "Update Dish";
    document.getElementById('cancel-edit-btn').style.display = "inline-flex";

    document.querySelector('.form-card').scrollIntoView({ behavior: 'smooth' });
};

function cancelEditMenuItem() {
    document.getElementById('edit-item-id').value = '';
    document.getElementById('menu-item-form').reset();
    
    document.getElementById('form-action-title').textContent = "Add New Dish";
    document.getElementById('save-item-btn').textContent = "Add to Menu";
    document.getElementById('cancel-edit-btn').style.display = "none";
}

window.deleteMenuItem = async function(itemId) {
    if (confirm("Are you sure you want to permanently delete this dish from the menu?")) {
        if (databaseSyncAvailable) {
            try {
                const response = await fetch(`/api/menu/${itemId}`, {
                    method: 'DELETE'
                });
                if (response.status === 401) {
                    showLoginScreen('Your session expired. Sign in again.');
                    return;
                }
                if (response.ok) {
                    state.menu = state.menu.filter(item => item.id !== itemId);
                } else {
                    throw new Error("Failed to delete menu item on server.");
                }
            } catch (err) {
                console.error(err);
                alert("Failed to delete item from server.");
                return;
            }
        } else {
            state.menu = state.menu.filter(item => item.id !== itemId);
            saveState();
        }

        renderMenuManagement();
        renderMenu();
    }
};

async function handleFormSubmit(e) {
    e.preventDefault();

    const editId = document.getElementById('edit-item-id').value;
    const name = document.getElementById('menu-item-name').value.trim();
    const nameSi = document.getElementById('menu-item-name-si').value.trim();
    const price = parseFloat(document.getElementById('menu-item-price').value);
    const largePriceVal = document.getElementById('menu-item-price-large').value;
    const priceLarge = largePriceVal ? parseFloat(largePriceVal) : null;
    const category = document.getElementById('menu-item-category').value;
    const status = document.getElementById('menu-item-status').value;
    const description = document.getElementById('menu-item-description').value.trim();

    const dishData = {
        name,
        nameSi: nameSi || null,
        price,
        priceLarge,
        category,
        status,
        description
    };

    if (databaseSyncAvailable) {
        try {
            if (editId) {
                const response = await fetch(`/api/menu/${editId}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(dishData)
                });
                if (response.status === 401) {
                    showLoginScreen('Your session expired. Sign in again.');
                    return;
                }
                if (response.ok) {
                    const updated = await response.json();
                    const index = state.menu.findIndex(i => i.id == editId);
                    if (index !== -1) {
                        state.menu[index] = {
                            id: updated.id,
                            name: updated.name,
                            nameSi: updated.name_si || "",
                            category: updated.category,
                            price: parseFloat(updated.price),
                            priceLarge: updated.price_large ? parseFloat(updated.price_large) : null,
                            description: updated.description || "",
                            status: updated.status
                        };
                    }
                } else {
                    throw new Error("Failed to update menu item on server.");
                }
            } else {
                const response = await fetch('/api/menu', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(dishData)
                });
                if (response.status === 401) {
                    showLoginScreen('Your session expired. Sign in again.');
                    return;
                }
                if (response.ok) {
                    const created = await response.json();
                    state.menu.push({
                        id: created.id,
                        name: created.name,
                        nameSi: created.name_si || "",
                        category: created.category,
                        price: parseFloat(created.price),
                        priceLarge: created.price_large ? parseFloat(created.price_large) : null,
                        description: created.description || "",
                        status: created.status
                    });
                    state.portionSelections[created.id] = 'regular';
                } else {
                    throw new Error("Failed to add menu item on server.");
                }
            }
        } catch (err) {
            console.error(err);
            alert("Failed to save menu changes to server.");
            return;
        }
    } else {
        if (editId) {
            const item = state.menu.find(i => i.id == editId);
            if (item) {
                item.name = name;
                item.nameSi = nameSi;
                item.price = price;
                item.priceLarge = priceLarge;
                item.category = category;
                item.status = status;
                item.description = description;
            }
        } else {
            const newId = state.menu.length > 0 ? Math.max(...state.menu.map(i => i.id)) + 1 : 1;
            state.menu.push({
                id: newId,
                name,
                nameSi,
                price,
                priceLarge,
                category,
                status,
                description
            });
            state.portionSelections[newId] = 'regular';
        }
        saveState();
    }

    cancelEditMenuItem();
    renderMenuManagement();
    renderMenu();
}

// -----------------------------------------
// 11. EVENT LISTENERS ATTACHMENTS
// -----------------------------------------
document.addEventListener('DOMContentLoaded', async () => {
    bindLoginControls();

    const authenticated = await checkSession();
    if (!authenticated) {
        showLoginScreen();
        return;
    }

    showAuthenticatedApp();

    syncViewportInsets();
    window.addEventListener('resize', syncViewportInsets);
    window.addEventListener('orientationchange', syncViewportInsets);
    if (window.visualViewport) {
        window.visualViewport.addEventListener('resize', syncViewportInsets);
        window.visualViewport.addEventListener('scroll', syncViewportInsets);
    }
    
    // Load shared database state, falling back to browser storage when offline/local.
    await loadState();
    
    // Start dates ticker clock
    startClock();
    
    // Main POS lists default render
    renderMenu();
    renderCart();

    // Bottom Navigation bindings
    document.querySelectorAll('.nav-item').forEach(btn => {
        btn.addEventListener('click', () => {
            const tabId = btn.getAttribute('data-tab');
            switchTab(tabId);
        });
    });

    // POS Settings Event Listeners
    const searchInput = document.getElementById('search-input');
    const clearSearchBtn = document.getElementById('clear-search-btn');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            state.searchText = e.target.value;
            if (state.searchText) {
                clearSearchBtn.style.display = 'block';
            } else {
                clearSearchBtn.style.display = 'none';
            }
            renderMenu();
        });
    }

    if (clearSearchBtn) {
        clearSearchBtn.addEventListener('click', () => {
            searchInput.value = '';
            state.searchText = '';
            clearSearchBtn.style.display = 'none';
            renderMenu();
        });
    }

    // Grid/List View Toggler
    const toggleViewBtn = document.getElementById('toggle-view-btn');
    if (toggleViewBtn) {
        toggleViewBtn.addEventListener('click', () => {
            const menuGrid = document.getElementById('menu-items-grid');
            if (menuGrid) {
                if (menuGrid.classList.contains('list-view')) {
                    menuGrid.classList.remove('list-view');
                    state.menuLayout = 'grid';
                } else {
                    menuGrid.classList.add('list-view');
                    state.menuLayout = 'list';
                }
                renderMenu();
                saveState();
            }
        });
    }

    // Mobile Close Cart Panel drawer
    const mobileCloseCartBtn = document.getElementById('mobile-close-cart-btn');
    if (mobileCloseCartBtn) {
        mobileCloseCartBtn.addEventListener('click', () => {
            const cartPanel = document.getElementById('cart-panel');
            if (cartPanel) cartPanel.classList.remove('active');
        });
    }

    // Order type selection toggle (for service charges recalculations)
    const orderTypeSelect = document.getElementById('order-type');
    if (orderTypeSelect) {
        orderTypeSelect.addEventListener('change', () => {
            renderCart();
            saveTransientCart();
        });
    }

    const tableNumberSelect = document.getElementById('table-number');
    if (tableNumberSelect) {
        tableNumberSelect.addEventListener('change', () => {
            saveTransientCart();
        });
    }

    const customerNameInput = document.getElementById('customer-name');
    if (customerNameInput) {
        customerNameInput.addEventListener('input', () => {
            saveTransientCart();
        });
    }

    // Clear cart binding
    const clearCartBtn = document.getElementById('clear-cart-btn');
    if (clearCartBtn) {
        clearCartBtn.addEventListener('click', () => {
            if (confirm("Are you sure you want to clear the current bill?")) {
                clearCurrentCart();
            }
        });
    }

    // Hold Order (Send to kitchen)
    const holdOrderBtn = document.getElementById('hold-order-btn');
    if (holdOrderBtn) {
        holdOrderBtn.addEventListener('click', sendOrderToKitchen);
    }

    // Collect Payment checkout
    const checkoutBtn = document.getElementById('checkout-btn');
    if (checkoutBtn) {
        checkoutBtn.addEventListener('click', startCheckoutDirect);
    }

    // -------------------------------------
    // Modals Controls Binding
    // -------------------------------------

    // Discount Modals
    const discModal = document.getElementById('discount-modal');
    const addDiscBtn = document.getElementById('add-discount-btn');
    const closeDiscBtn = document.getElementById('close-discount-modal-btn');
    const applyDiscBtn = document.getElementById('apply-discount-confirm-btn');
    const removeDiscBtn = document.getElementById('remove-discount-btn');
    
    let tempDiscountType = 'percent';

    if (addDiscBtn) {
        addDiscBtn.addEventListener('click', () => {
            tempDiscountType = state.discount.type;
            
            // set active states
            document.querySelectorAll('.discount-type-btn').forEach(btn => {
                btn.classList.remove('active');
                if (btn.getAttribute('data-type') === tempDiscountType) {
                    btn.classList.add('active');
                }
            });

            document.getElementById('discount-value-input').value = state.discount.value || '';
            discModal.classList.add('active');
        });
    }

    document.querySelectorAll('.discount-type-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            tempDiscountType = btn.getAttribute('data-type');
            document.querySelectorAll('.discount-type-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
        });
    });

    if (closeDiscBtn) {
        closeDiscBtn.addEventListener('click', () => {
            discModal.classList.remove('active');
        });
    }

    if (applyDiscBtn) {
        applyDiscBtn.addEventListener('click', () => {
            const val = parseFloat(document.getElementById('discount-value-input').value) || 0;
            state.discount = {
                type: tempDiscountType,
                value: Math.max(0, val)
            };
            discModal.classList.remove('active');
            renderCart();
            saveState();
        });
    }

    if (removeDiscBtn) {
        removeDiscBtn.addEventListener('click', () => {
            state.discount = { type: 'percent', value: 0 };
            renderCart();
            saveState();
        });
    }

    // Split Bill Modals
    const splitModal = document.getElementById('split-modal');
    const splitBillBtn = document.getElementById('split-bill-btn');
    const closeSplitBtn = document.getElementById('close-split-modal-btn');
    const applySplitBtn = document.getElementById('apply-split-confirm-btn');
    const splitGuestsInput = document.getElementById('split-guests-input');
    const splitPlus = document.getElementById('split-plus-btn');
    const splitMinus = document.getElementById('split-minus-btn');

    if (splitBillBtn) {
        splitBillBtn.addEventListener('click', () => {
            splitGuestsInput.value = state.splitGuests || 2;
            splitModal.classList.add('active');
        });
    }

    if (splitPlus) {
        splitPlus.addEventListener('click', () => {
            let val = parseInt(splitGuestsInput.value) || 2;
            splitGuestsInput.value = val + 1;
        });
    }

    if (splitMinus) {
        splitMinus.addEventListener('click', () => {
            let val = parseInt(splitGuestsInput.value) || 2;
            if (val > 2) splitGuestsInput.value = val - 1;
        });
    }

    if (closeSplitBtn) {
        closeSplitBtn.addEventListener('click', () => {
            state.splitGuests = null;
            splitModal.classList.remove('active');
            renderCart();
            saveState();
        });
    }

    if (applySplitBtn) {
        applySplitBtn.addEventListener('click', () => {
            const val = parseInt(splitGuestsInput.value) || 2;
            state.splitGuests = val;
            splitModal.classList.remove('active');
            renderCart();
            saveState();
        });
    }

    // Payment/Checkout Modal
    document.querySelectorAll('.payment-method-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const method = btn.getAttribute('data-method');
            setPaymentMethod(method);
        });
    });

    const cashRecInput = document.getElementById('cash-received');
    if (cashRecInput) {
        cashRecInput.addEventListener('input', calculateCashChange);
    }

    const closeCheckoutBtn = document.getElementById('close-checkout-modal-btn');
    if (closeCheckoutBtn) {
        closeCheckoutBtn.addEventListener('click', () => {
            document.getElementById('checkout-modal').classList.remove('active');
        });
    }

    const finalizePaymentBtn = document.getElementById('finalize-payment-btn');
    if (finalizePaymentBtn) {
        finalizePaymentBtn.addEventListener('click', finalizePayment);
    }

    // Receipt Modal controls
    const closeReceiptBtn = document.getElementById('close-receipt-modal-btn');
    if (closeReceiptBtn) {
        closeReceiptBtn.addEventListener('click', () => {
            document.getElementById('receipt-modal').classList.remove('active');
        });
    }

    // POS Add Food Dialog Modals
    const addFoodModal = document.getElementById('add-food-modal');
    const posAddFoodBtn = document.getElementById('pos-add-food-btn');
    const closeAddFoodBtn = document.getElementById('close-add-food-modal-btn');
    const posAddFoodForm = document.getElementById('pos-add-food-form');

    if (posAddFoodBtn) {
        posAddFoodBtn.addEventListener('click', () => {
            if (posAddFoodForm) posAddFoodForm.reset();
            addFoodModal.classList.add('active');
            
            // Auto pre-select category based on current category selection if active
            const currentCatSelect = document.getElementById('pos-food-category');
            if (currentCatSelect && state.selectedCategory && state.selectedCategory !== 'all') {
                currentCatSelect.value = state.selectedCategory;
            }
        });
    }

    if (closeAddFoodBtn) {
        closeAddFoodBtn.addEventListener('click', () => {
            addFoodModal.classList.remove('active');
        });
    }

    if (posAddFoodForm) {
        posAddFoodForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const name = document.getElementById('pos-food-name').value.trim();
            const nameSi = document.getElementById('pos-food-name-si').value.trim();
            const price = parseFloat(document.getElementById('pos-food-price').value);
            const category = document.getElementById('pos-food-category').value;
            const description = document.getElementById('pos-food-description').value.trim();

            if (!name || isNaN(price) || price < 0) {
                alert("Please enter a valid dish name and price.");
                return;
            }

            const dishData = {
                name: name,
                nameSi: nameSi || null,
                price: price,
                priceLarge: null,
                category: category,
                status: 'available',
                description: description || ''
            };

            let addedItemId = null;

            if (databaseSyncAvailable) {
                try {
                    const response = await fetch('/api/menu', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(dishData)
                    });
                    if (response.status === 401) {
                        showLoginScreen('Your session expired. Sign in again.');
                        return;
                    }
                    if (response.ok) {
                        const created = await response.json();
                        state.menu.push({
                            id: created.id,
                            name: created.name,
                            nameSi: created.name_si || "",
                            category: created.category,
                            price: parseFloat(created.price),
                            priceLarge: null,
                            description: created.description || "",
                            status: created.status
                        });
                        addedItemId = created.id;
                        state.portionSelections[created.id] = 'regular';
                    } else {
                        throw new Error("Failed to save dish to server.");
                    }
                } catch (err) {
                    console.error(err);
                    alert("Failed to add new dish on server.");
                    return;
                }
            } else {
                const newId = state.menu.length > 0 ? Math.max(...state.menu.map(i => i.id)) + 1 : 1;
                state.menu.push({
                    id: newId,
                    ...dishData
                });
                addedItemId = newId;
                state.portionSelections[newId] = 'regular';
                saveState();
            }

            if (addedItemId !== null) {
                addToCart(null, addedItemId);
            }

            addFoodModal.classList.remove('active');
            posAddFoodForm.reset();

            renderMenu();
            renderMenuManagement();
        });
    }

    const printReceiptBtn = document.getElementById('print-receipt-btn');
    if (printReceiptBtn) {
        printReceiptBtn.addEventListener('click', () => {
            window.print();
        });
    }

    // Kitchen Queue Filter tabs
    document.querySelectorAll('.filter-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            activeOrderFilter = tab.getAttribute('data-filter');
            renderActiveOrders();
        });
    });

    // Analytics transactions log cleaner
    const clearTxsBtn = document.getElementById('clear-transactions-btn');
    if (clearTxsBtn) {
        clearTxsBtn.addEventListener('click', async () => {
            const password = prompt("Enter Manager Password to clear today's transactions:");
            if (password === null) return;
            
            if (databaseSyncAvailable) {
                try {
                    const localStartOfDay = new Date();
                    localStartOfDay.setHours(0, 0, 0, 0);
                    const response = await fetch('/api/reports/today', {
                        method: 'DELETE',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ password, start: localStartOfDay.getTime() })
                    });
                    if (response.status === 401) {
                        alert("Invalid manager password. Clearance unauthorized.");
                        return;
                    }
                    if (response.ok) {
                        state.salesHistory = [];
                        renderReports();
                        alert("Today's transaction log successfully cleared.");
                    } else {
                        throw new Error("Failed to clear database logs.");
                    }
                } catch (err) {
                    console.error(err);
                    alert("Failed to clear transaction history on server.");
                }
            } else {
                if (password === "admin123") {
                    state.salesHistory = [];
                    saveState();
                    renderReports();
                    alert("Today's transaction log successfully cleared.");
                } else {
                    alert("Invalid manager password. Clearance unauthorized.");
                }
            }
        });
    }

    // Menu Management Actions
    const formItem = document.getElementById('menu-item-form');
    if (formItem) {
        formItem.addEventListener('submit', handleFormSubmit);
    }

    const cancelEditBtn = document.getElementById('cancel-edit-btn');
    if (cancelEditBtn) {
        cancelEditBtn.addEventListener('click', cancelEditMenuItem);
    }

    const resetDefaultsBtn = document.getElementById('reset-default-menu-btn');
    if (resetDefaultsBtn) {
        resetDefaultsBtn.addEventListener('click', () => {
            if (confirm("Are you sure you want to reset the menu catalog to its original default dishes? This will replace any custom changes you made!")) {
                resetToDefaults();
                renderMenuManagement();
                renderMenu();
            }
        });
    }

    // Mobile drawer panel toggle
    const mobileCartToggle = document.getElementById('mobile-cart-toggle-btn');
    const cartPanel = document.getElementById('cart-panel');
    if (mobileCartToggle && cartPanel) {
        mobileCartToggle.addEventListener('click', () => {
            cartPanel.classList.toggle('active');
        });
    }

    // Auto close modals when clicking on background backdrop
    document.querySelectorAll('.modal-backdrop').forEach(backdrop => {
        backdrop.addEventListener('click', (e) => {
            // Close only if backdrop itself is clicked, not inner contents
            if (e.target === backdrop) {
                backdrop.classList.remove('active');
            }
        });
    });

});
