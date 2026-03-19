/* ===== MatrixTV SPA ===== */
let currentUser = null;
let currentPage = 'home';
let searchTimeout = null;

// ===== API Helper =====
async function api(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

async function apiForm(url, formData, method = 'POST') {
  const res = await fetch(url, { method, body: formData });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

// ===== Toast =====
function toast(message, type = 'info') {
  const container = document.getElementById('toastContainer');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

// ===== Modal =====
function openModal(id) {
  document.getElementById(id).classList.add('active');
}

function closeModal(id) {
  document.getElementById(id).classList.remove('active');
}

// ===== Auth =====
let authMode = 'login';

function switchAuthTab(mode) {
  authMode = mode;
  document.querySelectorAll('.modal-tab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.modal-tab')[mode === 'login' ? 0 : 1].classList.add('active');
  document.getElementById('authTitle').textContent = mode === 'login' ? 'Вход' : 'Регистрация';
  document.getElementById('authSubmitBtn').textContent = mode === 'login' ? 'Войти' : 'Зарегистрироваться';
  document.getElementById('authError').textContent = '';
  renderAuthFields();
}

function renderAuthFields() {
  const fields = document.getElementById('authFields');
  if (authMode === 'login') {
    fields.innerHTML = `
      <div class="form-group">
        <label>Имя пользователя или Email</label>
        <input type="text" name="username" required placeholder="Введите логин или email">
      </div>
      <div class="form-group">
        <label>Пароль</label>
        <input type="password" name="password" required placeholder="Введите пароль">
      </div>
    `;
  } else {
    fields.innerHTML = `
      <div class="form-group">
        <label>Имя пользователя</label>
        <input type="text" name="username" required placeholder="3-20 символов" pattern="[a-zA-Z0-9_]{3,20}">
      </div>
      <div class="form-group">
        <label>Email</label>
        <input type="email" name="email" required placeholder="you@example.com">
      </div>
      <div class="form-group">
        <label>Пароль</label>
        <input type="password" name="password" required placeholder="Минимум 6 символов" minlength="6">
      </div>
    `;
  }
}

async function handleAuth(e) {
  e.preventDefault();
  const form = e.target;
  const errorEl = document.getElementById('authError');
  errorEl.textContent = '';

  const body = {};
  new FormData(form).forEach((v, k) => body[k] = v);

  try {
    const url = authMode === 'login' ? '/api/auth/login' : '/api/auth/register';
    const data = await api(url, { method: 'POST', body: JSON.stringify(body) });
    currentUser = data.user;
    closeModal('authModal');
    renderNav();
    navigate(currentPage);
    toast(authMode === 'login' ? 'Добро пожаловать!' : 'Регистрация успешна!', 'success');
  } catch (err) {
    errorEl.textContent = err.message;
  }
}

async function logout() {
  await api('/api/auth/logout', { method: 'POST' });
  currentUser = null;
  document.getElementById('userDropdown').classList.remove('active');
  renderNav();
  navigate('home');
  toast('Вы вышли из аккаунта', 'info');
}

// ===== Navigation =====
function navigate(page, param) {
  currentPage = page;
  document.getElementById('userDropdown').classList.remove('active');
  window.scrollTo(0, 0);

  switch (page) {
    case 'home': renderHome(); break;
    case 'anime': renderAnimeDetail(param); break;
    case 'favorites': renderFavorites(); break;
    case 'admin': renderAdmin(param || 'dashboard'); break;
    default: renderHome();
  }
}

// ===== Render Nav =====
function renderNav() {
  const actions = document.getElementById('navActions');
  if (currentUser) {
    actions.innerHTML = `
      <div class="user-menu" onclick="toggleDropdown()">
        <div class="avatar">${currentUser.username[0].toUpperCase()}</div>
        <span>${currentUser.username}</span>
        <i class="fas fa-chevron-down" style="font-size:11px;color:var(--text-muted)"></i>
      </div>
    `;
    const dropdown = document.getElementById('userDropdown');
    dropdown.innerHTML = `
      <a href="#" onclick="navigate('favorites');return false"><i class="fas fa-heart"></i> Избранное</a>
      ${currentUser.role === 'admin' ? '<a href="#" onclick="navigate(\'admin\');return false"><i class="fas fa-cog"></i> Админ-панель</a>' : ''}
      <button onclick="logout()"><i class="fas fa-sign-out-alt"></i> Выйти</button>
    `;
  } else {
    actions.innerHTML = `
      <button class="btn btn-outline" onclick="switchAuthTab('login');openModal('authModal')">Вход</button>
      <button class="btn btn-primary" onclick="switchAuthTab('register');openModal('authModal')">Регистрация</button>
    `;
  }
}

function toggleDropdown() {
  document.getElementById('userDropdown').classList.toggle('active');
}

// Close dropdown on outside click
document.addEventListener('click', (e) => {
  if (!e.target.closest('.user-menu') && !e.target.closest('.user-dropdown')) {
    document.getElementById('userDropdown').classList.remove('active');
  }
});

// ===== Search =====
function debounceSearch() {
  clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => {
    if (currentPage !== 'admin') {
      renderHome(document.getElementById('searchInput').value);
    }
  }, 400);
}

// ===== HOME PAGE =====
async function renderHome(search = '', genre = '', sort = '') {
  const app = document.getElementById('app');
  const searchVal = search || document.getElementById('searchInput').value || '';

  app.innerHTML = `
    <div class="hero">
      <h1>MatrixTV</h1>
      <p>Смотри лучшее аниме онлайн бесплатно в высоком качестве</p>
      <div class="hero-filters">
        <button class="filter-chip ${!genre ? 'active' : ''}" onclick="renderHome('','','')">Все</button>
        <button class="filter-chip ${genre === 'Сёнен' ? 'active' : ''}" onclick="renderHome('','Сёнен','')">Сёнен</button>
        <button class="filter-chip ${genre === 'Романтика' ? 'active' : ''}" onclick="renderHome('','Романтика','')">Романтика</button>
        <button class="filter-chip ${genre === 'Фэнтези' ? 'active' : ''}" onclick="renderHome('','Фэнтези','')">Фэнтези</button>
        <button class="filter-chip ${genre === 'Экшен' ? 'active' : ''}" onclick="renderHome('','Экшен','')">Экшен</button>
        <button class="filter-chip ${genre === 'Комедия' ? 'active' : ''}" onclick="renderHome('','Комедия','')">Комедия</button>
      </div>
    </div>
    <div class="section">
      <div class="section-title">Каталог аниме</div>
      <div id="animeGrid" class="anime-grid"><div class="loading"><div class="spinner"></div></div></div>
    </div>
    <div class="footer">MatrixTV &copy; 2026 — Все права защищены</div>
  `;

  try {
    let url = `/api/anime?limit=30`;
    if (searchVal) url += `&search=${encodeURIComponent(searchVal)}`;
    if (genre) url += `&genre=${encodeURIComponent(genre)}`;
    if (sort) url += `&sort=${sort}`;

    const data = await api(url);
    const grid = document.getElementById('animeGrid');

    if (data.items.length === 0) {
      grid.innerHTML = `<div class="empty-state"><i class="fas fa-film"></i><p>Аниме не найдено</p></div>`;
      return;
    }

    grid.innerHTML = data.items.map(a => `
      <div class="anime-card" onclick="navigate('anime', ${a.id})">
        <div class="poster">
          <img src="${a.poster}" alt="${a.title}" onerror="this.src='/img/no-poster.png'">
          <span class="badge">${a.status === 'completed' ? 'Завершён' : a.status === 'announced' ? 'Анонс' : 'Онгоинг'}</span>
          ${a.rating > 0 ? `<span class="rating"><i class="fas fa-star"></i> ${a.rating.toFixed(1)}</span>` : ''}
        </div>
        <div class="card-info">
          <h3>${a.title}</h3>
          <div class="meta">
            ${a.year ? `<span>${a.year}</span>` : ''}
            ${a.episodes ? `<span>${a.episodes} эп.</span>` : ''}
            <span><i class="fas fa-eye"></i> ${a.views}</span>
          </div>
        </div>
      </div>
    `).join('');
  } catch (err) {
    document.getElementById('animeGrid').innerHTML = `<div class="empty-state"><p>Ошибка загрузки</p></div>`;
  }
}

// ===== ANIME DETAIL =====
async function renderAnimeDetail(id) {
  const app = document.getElementById('app');
  app.innerHTML = `<div class="loading" style="padding:100px"><div class="spinner"></div></div>`;

  try {
    const data = await api(`/api/anime/${id}`);
    const a = data.anime;
    const genres = a.genre ? a.genre.split(',').map(g => `<span class="meta-tag">${g.trim()}</span>`).join('') : '';

    app.innerHTML = `
      <div class="anime-detail">
        <div>
          <div class="detail-poster"><img src="${a.poster}" alt="${a.title}" onerror="this.src='/img/no-poster.png'"></div>
        </div>
        <div class="detail-info">
          <h1>${a.title}</h1>
          <div class="original-title">${a.title_original || ''}</div>
          <div class="detail-meta">
            ${genres}
            ${a.year ? `<span class="meta-tag"><i class="fas fa-calendar"></i> ${a.year}</span>` : ''}
            ${a.episodes ? `<span class="meta-tag"><i class="fas fa-list"></i> ${a.episodes} эпизодов</span>` : ''}
            <span class="meta-tag"><i class="fas fa-eye"></i> ${a.views} просмотров</span>
            <span class="meta-tag"><i class="fas fa-signal"></i> ${a.status === 'completed' ? 'Завершён' : a.status === 'announced' ? 'Анонс' : 'Онгоинг'}</span>
            ${a.rating > 0 ? `<span class="meta-tag"><i class="fas fa-star"></i> ${a.rating.toFixed(1)}</span>` : ''}
          </div>
          <div class="description">${a.description || 'Описание отсутствует.'}</div>
          <div class="detail-actions">
            ${currentUser ? `<button class="btn ${data.isFavorite ? 'btn-danger' : 'btn-primary'}" onclick="toggleFavorite(${a.id})">
              <i class="fas fa-heart"></i> ${data.isFavorite ? 'Убрать из избранного' : 'В избранное'}
            </button>` : ''}
            <button class="btn btn-outline" onclick="navigate('home')"><i class="fas fa-arrow-left"></i> Назад</button>
          </div>

          <div class="video-player">
            ${a.video_url ?
              (a.video_url.includes('youtube') || a.video_url.includes('youtu.be') ?
                `<iframe src="${a.video_url.replace('watch?v=', 'embed/')}" allowfullscreen></iframe>` :
                `<video controls src="${a.video_url}"></video>`) :
              `<div class="no-video"><i class="fas fa-play-circle" style="font-size:48px;margin-bottom:12px;display:block"></i>Видео пока не добавлено</div>`
            }
          </div>
        </div>

        <div class="comments-section">
          <h2><i class="fas fa-comments" style="color:var(--accent)"></i> Комментарии (${data.comments.length})</h2>
          ${currentUser ? `
            <div class="comment-form">
              <textarea id="commentText" placeholder="Напишите комментарий..." maxlength="1000"></textarea>
              <button class="btn btn-primary" onclick="addComment(${a.id})">Отправить</button>
            </div>
          ` : `<p style="color:var(--text-muted);margin-bottom:20px">Войдите, чтобы оставить комментарий</p>`}
          <div id="commentsList">
            ${data.comments.map(c => `
              <div class="comment-item">
                <div class="avatar">${c.username[0].toUpperCase()}</div>
                <div class="comment-body">
                  <div class="comment-header">
                    <span class="comment-username">${c.username}</span>
                    <span class="comment-date">${new Date(c.created_at).toLocaleDateString('ru-RU')}</span>
                  </div>
                  <div class="comment-text">${c.text}</div>
                </div>
              </div>
            `).join('')}
            ${data.comments.length === 0 ? '<div class="empty-state"><p>Пока нет комментариев</p></div>' : ''}
          </div>
        </div>
      </div>
      <div class="footer">MatrixTV &copy; 2026</div>
    `;
  } catch (err) {
    app.innerHTML = `<div class="empty-state" style="padding:100px"><p>Аниме не найдено</p><button class="btn btn-outline" onclick="navigate('home')">На главную</button></div>`;
  }
}

async function toggleFavorite(animeId) {
  try {
    const data = await api(`/api/anime/${animeId}/favorite`, { method: 'POST' });
    toast(data.favorited ? 'Добавлено в избранное' : 'Убрано из избранного', 'success');
    renderAnimeDetail(animeId);
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function addComment(animeId) {
  const text = document.getElementById('commentText').value.trim();
  if (!text) return;
  try {
    await api(`/api/anime/${animeId}/comments`, { method: 'POST', body: JSON.stringify({ text }) });
    toast('Комментарий добавлен', 'success');
    renderAnimeDetail(animeId);
  } catch (err) {
    toast(err.message, 'error');
  }
}

// ===== FAVORITES =====
async function renderFavorites() {
  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="section">
      <div class="section-title">Избранное</div>
      <div id="favGrid" class="anime-grid"><div class="loading"><div class="spinner"></div></div></div>
    </div>
  `;
  try {
    const data = await api('/api/anime/user/favorites');
    const grid = document.getElementById('favGrid');
    if (data.items.length === 0) {
      grid.innerHTML = `<div class="empty-state"><i class="fas fa-heart"></i><p>Избранное пусто</p></div>`;
      return;
    }
    grid.innerHTML = data.items.map(a => `
      <div class="anime-card" onclick="navigate('anime', ${a.id})">
        <div class="poster">
          <img src="${a.poster}" alt="${a.title}" onerror="this.src='/img/no-poster.png'">
        </div>
        <div class="card-info"><h3>${a.title}</h3></div>
      </div>
    `).join('');
  } catch (err) {
    document.getElementById('favGrid').innerHTML = `<div class="empty-state"><p>Ошибка загрузки</p></div>`;
  }
}

// ===== ADMIN PANEL =====
async function renderAdmin(tab = 'dashboard') {
  if (!currentUser || currentUser.role !== 'admin') {
    toast('Доступ запрещён', 'error');
    return navigate('home');
  }

  const app = document.getElementById('app');
  app.innerHTML = `
    <div class="admin-layout">
      <div class="admin-sidebar">
        <h3>Панель управления</h3>
        <nav class="admin-nav">
          <a href="#" class="${tab === 'dashboard' ? 'active' : ''}" onclick="navigate('admin','dashboard');return false">
            <i class="fas fa-chart-bar"></i> Статистика
          </a>
          <a href="#" class="${tab === 'anime' ? 'active' : ''}" onclick="navigate('admin','anime');return false">
            <i class="fas fa-film"></i> Аниме
          </a>
          <a href="#" class="${tab === 'add-anime' ? 'active' : ''}" onclick="navigate('admin','add-anime');return false">
            <i class="fas fa-plus"></i> Добавить аниме
          </a>
          <a href="#" class="${tab === 'users' ? 'active' : ''}" onclick="navigate('admin','users');return false">
            <i class="fas fa-users"></i> Пользователи
          </a>
          <a href="#" onclick="navigate('home');return false">
            <i class="fas fa-arrow-left"></i> На сайт
          </a>
        </nav>
      </div>
      <div class="admin-content" id="adminContent"><div class="loading"><div class="spinner"></div></div></div>
    </div>
  `;

  switch (tab) {
    case 'dashboard': await renderAdminDashboard(); break;
    case 'anime': await renderAdminAnime(); break;
    case 'add-anime': renderAdminAddAnime(); break;
    case 'edit-anime': break;
    case 'users': await renderAdminUsers(); break;
  }
}

async function renderAdminDashboard() {
  const content = document.getElementById('adminContent');
  try {
    const data = await api('/api/admin/stats');
    content.innerHTML = `
      <h1>Статистика</h1>
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-icon purple"><i class="fas fa-users"></i></div>
          <div class="stat-value">${data.totalUsers}</div>
          <div class="stat-label">Пользователей</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon green"><i class="fas fa-film"></i></div>
          <div class="stat-value">${data.totalAnime}</div>
          <div class="stat-label">Аниме</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon orange"><i class="fas fa-comments"></i></div>
          <div class="stat-value">${data.totalComments}</div>
          <div class="stat-label">Комментариев</div>
        </div>
        <div class="stat-card">
          <div class="stat-icon red"><i class="fas fa-eye"></i></div>
          <div class="stat-value">${data.totalViews.toLocaleString()}</div>
          <div class="stat-label">Просмотров</div>
        </div>
      </div>

      <h2 style="margin-bottom:16px">Топ аниме по просмотрам</h2>
      ${data.topAnime.length > 0 ? `
        <table class="data-table">
          <thead><tr><th>ID</th><th>Название</th><th>Просмотры</th><th>Рейтинг</th></tr></thead>
          <tbody>
            ${data.topAnime.map(a => `
              <tr>
                <td>${a.id}</td>
                <td>${a.title}</td>
                <td>${a.views.toLocaleString()}</td>
                <td>${a.rating ? a.rating.toFixed(1) : '—'}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      ` : '<div class="empty-state"><p>Нет данных</p></div>'}

      <h2 style="margin:32px 0 16px">Последние пользователи</h2>
      ${data.recentUsers.length > 0 ? `
        <table class="data-table">
          <thead><tr><th>ID</th><th>Имя</th><th>Email</th><th>Роль</th><th>Дата</th></tr></thead>
          <tbody>
            ${data.recentUsers.map(u => `
              <tr>
                <td>${u.id}</td>
                <td>${u.username}</td>
                <td>${u.email}</td>
                <td><span class="status-badge ${u.role === 'admin' ? 'ongoing' : 'active'}">${u.role}</span></td>
                <td>${new Date(u.created_at).toLocaleDateString('ru-RU')}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      ` : ''}
    `;
  } catch (err) {
    content.innerHTML = `<div class="empty-state"><p>Ошибка загрузки статистики</p></div>`;
  }
}

async function renderAdminAnime() {
  const content = document.getElementById('adminContent');
  try {
    const data = await api('/api/anime?limit=100');
    content.innerHTML = `
      <h1>Управление аниме</h1>
      <button class="btn btn-primary" style="margin-bottom:20px" onclick="navigate('admin','add-anime')">
        <i class="fas fa-plus"></i> Добавить аниме
      </button>
      ${data.items.length > 0 ? `
        <table class="data-table">
          <thead><tr><th>ID</th><th>Постер</th><th>Название</th><th>Год</th><th>Статус</th><th>Просмотры</th><th>Действия</th></tr></thead>
          <tbody>
            ${data.items.map(a => `
              <tr>
                <td>${a.id}</td>
                <td><img src="${a.poster}" style="width:40px;height:55px;object-fit:cover;border-radius:6px" onerror="this.src='/img/no-poster.png'"></td>
                <td>${a.title}</td>
                <td>${a.year || '—'}</td>
                <td><span class="status-badge ${a.status}">${a.status === 'completed' ? 'Завершён' : a.status === 'announced' ? 'Анонс' : 'Онгоинг'}</span></td>
                <td>${a.views}</td>
                <td>
                  <button class="btn btn-outline btn-sm" onclick="editAnime(${a.id})"><i class="fas fa-edit"></i></button>
                  <button class="btn btn-danger btn-sm" onclick="deleteAnime(${a.id})"><i class="fas fa-trash"></i></button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      ` : '<div class="empty-state"><p>Аниме ещё нет</p></div>'}
    `;
  } catch (err) {
    content.innerHTML = `<div class="empty-state"><p>Ошибка</p></div>`;
  }
}

function renderAdminAddAnime(anime = null) {
  const content = document.getElementById('adminContent');
  const isEdit = !!anime;
  content.innerHTML = `
    <h1>${isEdit ? 'Редактировать аниме' : 'Добавить аниме'}</h1>
    <form class="admin-form" id="animeForm" onsubmit="submitAnime(event, ${isEdit ? anime.id : 'null'})">
      <div class="form-group">
        <label>Название *</label>
        <input type="text" name="title" required value="${isEdit ? anime.title : ''}">
      </div>
      <div class="form-group">
        <label>Оригинальное название</label>
        <input type="text" name="title_original" value="${isEdit ? anime.title_original || '' : ''}">
      </div>
      <div class="form-group">
        <label>Описание</label>
        <textarea name="description" rows="4">${isEdit ? anime.description || '' : ''}</textarea>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>Жанры (через запятую)</label>
          <input type="text" name="genre" value="${isEdit ? anime.genre || '' : ''}" placeholder="Экшен, Фэнтези">
        </div>
        <div class="form-group">
          <label>Год</label>
          <input type="number" name="year" value="${isEdit ? anime.year || '' : ''}" min="1950" max="2030">
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label>Кол-во эпизодов</label>
          <input type="number" name="episodes" value="${isEdit ? anime.episodes || '' : ''}" min="0">
        </div>
        <div class="form-group">
          <label>Статус</label>
          <select name="status">
            <option value="ongoing" ${isEdit && anime.status === 'ongoing' ? 'selected' : ''}>Онгоинг</option>
            <option value="completed" ${isEdit && anime.status === 'completed' ? 'selected' : ''}>Завершён</option>
            <option value="announced" ${isEdit && anime.status === 'announced' ? 'selected' : ''}>Анонс</option>
          </select>
        </div>
      </div>
      <div class="form-group">
        <label>Постер (изображение)</label>
        <input type="file" name="poster" accept="image/*">
      </div>
      <div class="form-group">
        <label>Ссылка на видео (YouTube или прямая ссылка)</label>
        <input type="url" name="video_url" value="${isEdit ? anime.video_url || '' : ''}" placeholder="https://...">
      </div>
      <button type="submit" class="btn btn-primary form-submit">${isEdit ? 'Сохранить' : 'Добавить'}</button>
    </form>
  `;
}

async function submitAnime(e, editId) {
  e.preventDefault();
  const form = document.getElementById('animeForm');
  const formData = new FormData(form);

  try {
    if (editId) {
      await apiForm(`/api/admin/anime/${editId}`, formData, 'PUT');
      toast('Аниме обновлено', 'success');
    } else {
      await apiForm('/api/admin/anime', formData);
      toast('Аниме добавлено', 'success');
    }
    navigate('admin', 'anime');
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function editAnime(id) {
  try {
    const data = await api(`/api/anime/${id}`);
    navigate('admin', 'add-anime');
    setTimeout(() => renderAdminAddAnime(data.anime), 50);
  } catch (err) {
    toast('Ошибка загрузки', 'error');
  }
}

async function deleteAnime(id) {
  if (!confirm('Удалить это аниме?')) return;
  try {
    await api(`/api/admin/anime/${id}`, { method: 'DELETE' });
    toast('Аниме удалено', 'success');
    renderAdminAnime();
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function renderAdminUsers() {
  const content = document.getElementById('adminContent');
  try {
    const data = await api('/api/admin/users');
    content.innerHTML = `
      <h1>Пользователи</h1>
      <table class="data-table">
        <thead><tr><th>ID</th><th>Имя</th><th>Email</th><th>Роль</th><th>Статус</th><th>Дата</th><th>Действия</th></tr></thead>
        <tbody>
          ${data.users.map(u => `
            <tr>
              <td>${u.id}</td>
              <td>${u.username}</td>
              <td>${u.email}</td>
              <td><span class="status-badge ${u.role === 'admin' ? 'ongoing' : 'active'}">${u.role}</span></td>
              <td><span class="status-badge ${u.is_banned ? 'banned' : 'active'}">${u.is_banned ? 'Забанен' : 'Активен'}</span></td>
              <td>${new Date(u.created_at).toLocaleDateString('ru-RU')}</td>
              <td>
                ${u.role !== 'admin' ? `
                  <button class="btn ${u.is_banned ? 'btn-success' : 'btn-danger'} btn-sm" onclick="toggleBan(${u.id})">
                    ${u.is_banned ? 'Разбанить' : 'Забанить'}
                  </button>
                  <button class="btn btn-danger btn-sm" onclick="deleteUser(${u.id})"><i class="fas fa-trash"></i></button>
                ` : '<span style="color:var(--text-muted)">—</span>'}
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  } catch (err) {
    content.innerHTML = `<div class="empty-state"><p>Ошибка</p></div>`;
  }
}

async function toggleBan(userId) {
  try {
    await api(`/api/admin/users/${userId}/ban`, { method: 'POST' });
    toast('Статус обновлён', 'success');
    renderAdminUsers();
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function deleteUser(userId) {
  if (!confirm('Удалить пользователя?')) return;
  try {
    await api(`/api/admin/users/${userId}`, { method: 'DELETE' });
    toast('Пользователь удалён', 'success');
    renderAdminUsers();
  } catch (err) {
    toast(err.message, 'error');
  }
}

// ===== INIT =====
async function init() {
  renderAuthFields();
  try {
    const data = await api('/api/auth/me');
    if (data.user) currentUser = data.user;
  } catch (e) {}
  renderNav();
  navigate('home');
}

init();
