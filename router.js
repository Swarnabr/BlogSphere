// --------------------------------------------------
// LIGHTWEIGHT CLIENT-SIDE HASH ROUTER
// --------------------------------------------------

import { HomeView, bindHomeEvents, setActiveCategory } from './views/home.js';
import { PostView, bindPostEvents } from './views/post.js';
import { WriteView, bindWriteEvents } from './views/write.js';
import { DashboardView, bindDashboardEvents } from './views/dashboard.js';
import { LoginView, bindLoginEvents } from './views/login.js';
import { db } from './db.js';
import { searchState } from './main.js';

// Active route tracking
let currentRouteName = 'home';

const routes = [
  {
    path: '#/',
    name: 'home',
    handler: (params) => HomeView(params)
  },
  {
    path: '#/post/:id',
    name: 'post-detail',
    handler: (params) => PostView(params)
  },
  {
    path: '#/post/:id/edit',
    name: 'post-edit',
    handler: (params) => WriteView(params)
  },
  {
    path: '#/write',
    name: 'write',
    handler: (params) => WriteView(params)
  },
  {
    path: '#/dashboard',
    name: 'dashboard',
    handler: (params) => DashboardView(params)
  },
  {
    path: '#/login',
    name: 'login',
    handler: () => LoginView()
  }
];

// Helper to convert dynamic paths into regex patterns
// e.g., '#/post/:id' -> /^#\/post\/([^/]+)$/
function pathToRegex(path) {
  return new RegExp("^" + path.replace(/\//g, "\\/").replace(/:\w+/g, "([^\\/]+)") + "$");
}

// Function to resolve hash and render the correct page
export function handleRouting() {
  const fullHash = window.location.hash || '#/';
  const [hash, queryString] = fullHash.split('?');
  const appRoot = document.getElementById('app-root');
  
  // Process query parameters if present
  if (queryString) {
    const queryParams = new URLSearchParams(queryString);
    const searchVal = queryParams.get('search');
    const catVal = queryParams.get('category');
    
    if (searchVal !== null) {
      searchState.query = searchVal;
      setActiveCategory('All');
      const globalSearchInput = document.getElementById('global-search');
      if (globalSearchInput) globalSearchInput.value = searchVal;
      const clearBtn = document.getElementById('search-clear-btn');
      if (clearBtn) clearBtn.style.display = searchVal ? 'flex' : 'none';
    }
    if (catVal !== null) {
      setActiveCategory(catVal);
    }
  }
  
  // Close mobile drawer if open
  const mobileDrawer = document.getElementById('mobile-drawer');
  const menuBtn = document.getElementById('mobile-menu-btn');
  if (mobileDrawer && mobileDrawer.style.display !== 'none') {
    mobileDrawer.style.display = 'none';
    const closeIcon = menuBtn.querySelector('.menu-close-icon');
    const openIcon = menuBtn.querySelector('.menu-open-icon');
    if (closeIcon && openIcon) {
      closeIcon.style.display = 'none';
      openIcon.style.display = 'block';
    }
  }

  // Find matching route
  let matchedRoute = null;
  let matches = null;

  for (const r of routes) {
    const regex = pathToRegex(r.path);
    const m = hash.match(regex);
    if (m) {
      matchedRoute = r;
      matches = m;
      break;
    }
  }

  // Default fallback to Home
  if (!matchedRoute) {
    console.warn(`Route not found for hash: ${hash}. Redirecting to home.`);
    window.location.hash = '#/';
    return;
  }

  // Auth Guard Protection (Public access enabled for Home & Reading articles)
  const currentUser = db.getCurrentUser();
  const protectedRoutes = ['write', 'post-edit', 'dashboard'];
  
  if (!currentUser && protectedRoutes.includes(matchedRoute.name)) {
    window.location.hash = '#/login';
    return;
  }
  if (currentUser && matchedRoute.name === 'login') {
    window.location.hash = '#/';
    return;
  }

  // Extract path parameters
  // Matches array starts with full match, then capture groups
  const params = {};
  if (matches) {
    const paramNames = (matchedRoute.path.match(/:\w+/g) || []).map(p => p.slice(1));
    paramNames.forEach((name, idx) => {
      params[name] = decodeURIComponent(matches[idx + 1]);
    });
  }

  currentRouteName = matchedRoute.name;

  // Highlight active main layout links
  updateActiveNavigation(matchedRoute.name);

  // Render view
  try {
    appRoot.innerHTML = matchedRoute.handler(params);
    
    // Auto-scroll to top of page on navigation
    window.scrollTo({ top: 0, behavior: 'instant' });

    // Setup reading progress indicator logic
    setupReadingProgress(matchedRoute.name);

    // Call lifecycle events/bindings synchronously
    if (matchedRoute.name === 'home') {
      bindHomeEvents();
    } else if (matchedRoute.name === 'post-detail') {
      bindPostEvents(params.id);
    } else if (matchedRoute.name === 'write' || matchedRoute.name === 'post-edit') {
      bindWriteEvents(params.id);
    } else if (matchedRoute.name === 'dashboard') {
      bindDashboardEvents();
    } else if (matchedRoute.name === 'login') {
      bindLoginEvents();
    }
  } catch (error) {
    console.error("Error rendering view:", error);
    appRoot.innerHTML = `
      <div class="glass-card empty-state">
        <svg viewBox="0 0 24 24" width="48" height="48" stroke="currentColor" stroke-width="2" fill="none">
          <circle cx="12" cy="12" r="10"></circle>
          <line x1="12" y1="8" x2="12" y2="12"></line>
          <line x1="12" y1="16" x2="12.01" y2="16"></line>
        </svg>
        <h3>Something went wrong</h3>
        <p>An error occurred while loading this page. Let's return to the safety of the homepage.</p>
        <a href="#/" class="btn-gradient">Back to Home</a>
      </div>
    `;
  }
}

// Function to update active states in navbar menus
function updateActiveNavigation(routeName) {
  // Translate route name to dataset tag mapping in index.html
  let tag = 'home';
  if (routeName === 'write' || routeName === 'post-edit') tag = 'write';
  if (routeName === 'dashboard') tag = 'dashboard';

  // Desktop Links
  document.querySelectorAll('.nav-link').forEach(link => {
    if (link.getAttribute('data-route') === tag) {
      link.classList.add('active');
    } else {
      link.classList.remove('active');
    }
  });

  // Mobile Links
  document.querySelectorAll('.mobile-nav-link').forEach(link => {
    if (link.getAttribute('data-route') === tag) {
      link.classList.add('active');
    } else {
      link.classList.remove('active');
    }
  });
}

// Reading progress bar setup
let progressScrollListener = null;

function setupReadingProgress(routeName) {
  const bar = document.getElementById('reading-progress');
  if (!bar) return;

  // Reset bar width
  bar.style.width = '0%';

  // Remove previous scroll listener if registered
  if (progressScrollListener) {
    window.removeEventListener('scroll', progressScrollListener);
    progressScrollListener = null;
  }

  // Register progress bar scrolling ONLY on the detailed post view
  if (routeName === 'post-detail') {
    progressScrollListener = () => {
      const winScroll = document.body.scrollTop || document.documentElement.scrollTop;
      const height = document.documentElement.scrollHeight - document.documentElement.clientHeight;
      const scrolled = height > 0 ? (winScroll / height) * 100 : 0;
      bar.style.width = scrolled + "%";
    };
    window.addEventListener('scroll', progressScrollListener, { passive: true });
  }
}

// Initialize listening bindings
export function initRouter() {
  window.addEventListener('hashchange', handleRouting);
  // Initial load routing
  handleRouting();
}
