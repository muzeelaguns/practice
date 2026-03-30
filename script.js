/* 
  Paris Luxury Homes Estate - Main Script 
*/

const API_BASE = 'http://127.0.0.1:5000';

const APP = {
    init: function () {
        this.setupNavigation();
        if (document.querySelector('.property-grid')) this.renderMarketplace();
        if (document.querySelector('#admin-dashboard')) this.initAdmin();
        if (document.querySelector('.home-featured')) this.renderFeatured();
        this.updateContactNumbers();
    },

    setupNavigation: function () {
        const currentPath = window.location.pathname.split('/').pop() || 'index.html';
        document.querySelectorAll('.nav-links a').forEach(link => {
            if (link.getAttribute('href') === currentPath) link.classList.add('active');
        });
    },

    // --- API ---

    async fetchListings() {
        try {
            const res = await fetch(`${API_BASE}/api/listings`, { credentials: 'include' });
            return await res.json();
        } catch (e) { return []; }
    },

    async fetchSettings() {
        const res = await fetch(`${API_BASE}/api/settings`);
        return await res.json();
    },

    async login(email, password) {
        const res = await fetch(`${API_BASE}/api/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });
        return await res.json();
    },

    // --- Render ---

    async renderMarketplace() {
        const grid = document.querySelector('.property-grid');
        grid.innerHTML = '<p>Loading...</p>';
        const listings = await this.fetchListings();
        const active = listings.filter(l => l.status === 'active');
        grid.innerHTML = active.length ? '' : '<p>No listings.</p>';
        active.forEach(l => grid.innerHTML += this.createCardHTML(l));
    },

    async renderFeatured() {
        const grid = document.querySelector('.home-featured');
        if (!grid) return;
        const listings = await this.fetchListings();
        listings.filter(l => l.status === 'active').slice(0, 3).forEach(l => grid.innerHTML += this.createCardHTML(l));
    },

    createCardHTML: function (l) {
        // Use first image or placeholder
        const img = (l.images && l.images.length > 0) ? l.images[0] : 'https://images.unsplash.com/photo-1600596542815-e328700336f4';
        const phone = sessionStorage.getItem('agent_phone') || "08123492833";

        return `
            <div class="property-card">
                <div class="card-image"><img src="${img}" alt="${l.title}"></div>
                <div class="card-details">
                    <div class="price">${l.price}</div>
                    <h3>${l.title}</h3>
                    <div class="location">📍 ${l.location}</div>
                    <div class="features"><span>🛏️ ${l.beds} Beds</span><span>🚿 ${l.baths} Baths</span></div>
                    <a href="https://wa.me/234${phone.substring(1)}?text=Info on ${l.title}" class="btn" style="width:100%; text-align:center;">Contact Agent</a>
                </div>
            </div>`;
    },

    async updateContactNumbers() {
        const settings = await this.fetchSettings();
        if (settings.agent_phone) {
            sessionStorage.setItem('agent_phone', settings.agent_phone); // Cache it
            const phone = settings.agent_phone;
            document.querySelectorAll('a[href^="tel:"]').forEach(a => {
                a.href = `tel:${phone}`;
                a.textContent = `📞 ${phone}`;
            });
        }
    },

    // --- Admin ---

    initAdmin: function () {
        const loginSect = document.getElementById('login-section');
        const dash = document.getElementById('admin-dashboard');

        if (sessionStorage.getItem('is_admin') === 'true') {
            loginSect.style.display = 'none';
            dash.style.display = 'block';
            this.renderAdminTable();
            this.loadSettings();
        }

        document.getElementById('login-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const btn = e.target.querySelector('button');
            const originalText = btn.textContent;
            btn.textContent = 'Verifying...';
            btn.disabled = true;

            try {
                const res = await this.login(document.getElementById('username').value, document.getElementById('password').value);
                if (res.success) {
                    sessionStorage.setItem('is_admin', 'true');
                    loginSect.style.display = 'none';
                    dash.style.display = 'block';
                    this.renderAdminTable();
                    this.loadSettings();
                } else {
                    alert(res.message || 'Login Failed');
                }
            } catch (error) {
                console.error(error);
                alert('Connection Error: ' + error.message + '. Ensure server is running.');
            } finally {
                btn.textContent = originalText;
                btn.disabled = false;
            }
        });

        // Add (Multipart)
        document.getElementById('add-listing-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const formData = new FormData(e.target);
            const res = await fetch(`${API_BASE}/api/listings`, { method: 'POST', body: formData });
            if (res.ok) { alert('Posted!'); e.target.reset(); this.renderAdminTable(); }
            else { alert('Error.'); }
        });

        // Edit
        document.getElementById('edit-listing-form')?.addEventListener('submit', async (e) => {
            e.preventDefault();
            const id = document.getElementById('edit-id').value;
            const data = {
                title: document.getElementById('edit-title').value,
                price: document.getElementById('edit-price').value,
                location: document.getElementById('edit-location').value,
                beds: document.getElementById('edit-beds').value,
                baths: document.getElementById('edit-baths').value,
                desc: document.getElementById('edit-desc').value
            };
            const res = await fetch(`${API_BASE}/api/listings/${id}`, {
                method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
            });
            if (res.ok) {
                alert('Updated!');
                document.getElementById('edit-modal').style.display = 'none';
                this.renderAdminTable();
            }
        });

        // Settings
        document.getElementById('save-settings')?.addEventListener('click', async () => {
            const phone = document.getElementById('agent-phone').value;
            await fetch(`${API_BASE}/api/settings`, {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone })
            });
            alert('Settings Saved!');
        });
    },

    async loadSettings() {
        const s = await this.fetchSettings();
        if (s.agent_phone) document.getElementById('agent-phone').value = s.agent_phone;
    },

    async renderAdminTable() {
        const tbody = document.querySelector('#admin-listings-table tbody');
        if (!tbody) return;
        tbody.innerHTML = '<tr><td colspan="4">Loading...</td></tr>';
        const listings = await this.fetchListings();
        tbody.innerHTML = '';

        listings.forEach(l => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td>${l.title}</td>
                <td>${l.price}</td>
                <td>${l.status}</td>
                <td style="display:flex; gap:5px;">
                    <button onclick="APP.openEdit(${l.id})" class="btn-secondary" style="padding:5px; font-size:0.8rem;">Edit</button>
                    <button onclick="APP.toggleStatus(${l.id})" class="btn-secondary" style="padding:5px; font-size:0.8rem;">
                        ${l.status === 'active' ? 'Sold' : 'Active'}
                    </button>
                    <button onclick="APP.deleteListing(${l.id})" style="color:red; border:none; cursor:pointer;">X</button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    },

    async openEdit(id) {
        const listings = await this.fetchListings();
        const l = listings.find(x => x.id === id);
        if (l) {
            document.getElementById('edit-id').value = l.id;
            document.getElementById('edit-title').value = l.title;
            document.getElementById('edit-price').value = l.price;
            document.getElementById('edit-location').value = l.location;
            document.getElementById('edit-beds').value = l.beds;
            document.getElementById('edit-baths').value = l.baths;
            document.getElementById('edit-desc').value = l.description;
            document.getElementById('edit-modal').style.display = 'block';
        }
    },

    async toggleStatus(id) { await fetch(`${API_BASE}/api/listings/${id}/toggle`, { method: 'POST' }); this.renderAdminTable(); },
    async deleteListing(id) { if (confirm('Delete?')) { await fetch(`${API_BASE}/api/listings/${id}`, { method: 'DELETE' }); this.renderAdminTable(); } }
};

document.addEventListener('DOMContentLoaded', () => APP.init());
