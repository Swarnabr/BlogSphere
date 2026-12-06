// --------------------------------------------------
// APP ENTRY POINT & GLOBAL LAYOUT INITIALIZERS
// --------------------------------------------------

import { db } from './db.js';
import { initRouter, handleRouting } from './router.js';

// Global state for sharing search across pages
export const searchState = {
  query: '',
  onSearchChange: null // Registered by home view to refresh results
};

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  initMobileMenu();
  initGlobalSearch();
  initNewsletter();
  initAuthNav();
  initSocialLinks();
  
  // Register globally for ease of use in inline templates
  window.showToast = showToast;
  
  // Start the Router
  initRouter();
});

// --- THEME INITIALIZATION ---
function initTheme() {
  const themeToggleBtn = document.getElementById('theme-toggle-btn');
  if (!themeToggleBtn) return;

  // Retrieve saved theme or check client machine preferences
  const savedTheme = localStorage.getItem('blogsphere_theme') || localStorage.getItem('aether_theme');
  const userPrefersLight = window.matchMedia('(prefers-color-scheme: light)').matches;
  const initialTheme = savedTheme || (userPrefersLight ? 'light' : 'dark');

  document.documentElement.setAttribute('data-theme', initialTheme);

  themeToggleBtn.addEventListener('click', () => {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('blogsphere_theme', newTheme);
    
    showToast(`Switched to ${newTheme} mode`, 'info');
  });
}

// --- NAVBAR USER SESSION LOGIC ---
function initAuthNav() {
  updateNavUserProfile();
  window.addEventListener('auth-change', updateNavUserProfile);
  window.addEventListener('hashchange', updateNavUserProfile);
}

function updateNavUserProfile() {
  const container = document.getElementById('nav-user-profile');
  if (!container) return;

  const currentUser = db.getCurrentUser();
  if (currentUser) {
    container.innerHTML = `
      <div class="user-profile-pill">
        <a href="#/dashboard" title="View Dashboard" style="display: flex; align-items: center; gap: 8px; text-decoration: none; color: inherit;">
          <img src="${currentUser.avatar}" alt="${currentUser.name}" class="user-pill-avatar">
          <span class="user-pill-name">${currentUser.name}</span>
        </a>
        <button id="logout-btn" class="logout-btn" title="Sign Out" aria-label="Sign Out">
          <svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2.5" fill="none">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
            <polyline points="16 17 21 12 16 7"></polyline>
            <line x1="21" y1="12" x2="9" y2="12"></line>
          </svg>
        </button>
      </div>
    `;
    const logoutBtn = document.getElementById('logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        db.logoutUser();
        showToast("Logged out successfully", "info");
        updateNavUserProfile();
        window.location.hash = '#/login';
      });
    }
  } else {
    container.innerHTML = `
      <a href="#/login" class="btn-secondary" style="padding: 6px 14px; font-size: 13px; border-radius: var(--radius-full);">Sign In</a>
    `;
  }
}

// --- MOBILE MENU LOGIC ---
function initMobileMenu() {
  const menuBtn = document.getElementById('mobile-menu-btn');
  const drawer = document.getElementById('mobile-drawer');
  if (!menuBtn || !drawer) return;

  const openIcon = menuBtn.querySelector('.menu-open-icon');
  const closeIcon = menuBtn.querySelector('.menu-close-icon');

  menuBtn.addEventListener('click', () => {
    const isOpen = drawer.style.display !== 'none';
    
    if (isOpen) {
      drawer.style.display = 'none';
      closeIcon.style.display = 'none';
      openIcon.style.display = 'block';
    } else {
      drawer.style.display = 'flex';
      closeIcon.style.display = 'block';
      openIcon.style.display = 'none';
    }
  });
}

// --- GLOBAL SEARCH LOGIC ---
function initGlobalSearch() {
  const searchInput = document.getElementById('global-search');
  const clearBtn = document.getElementById('search-clear-btn');
  if (!searchInput) return;

  const triggerSearch = (val) => {
    searchState.query = val.trim();

    // Toggle clear button
    if (clearBtn) {
      clearBtn.style.display = val.length > 0 ? 'flex' : 'none';
    }

    // Router redirect: if user types in search while NOT on Home page, push to home
    if (window.location.hash !== '#/' && window.location.hash !== '') {
      window.location.hash = '#/';
      // Wait for route to swap before rendering filters
      setTimeout(() => {
        if (searchState.onSearchChange) {
          searchState.onSearchChange(searchState.query);
        }
      }, 80);
    } else {
      // Direct update of home view
      if (searchState.onSearchChange) {
        searchState.onSearchChange(searchState.query);
      }
    }
  };

  searchInput.addEventListener('input', (e) => {
    triggerSearch(e.target.value);
  });

  clearBtn.addEventListener('click', () => {
    searchInput.value = '';
    triggerSearch('');
    searchInput.focus();
  });

  // Keep search inputs updated if changed programmatically
  window.addEventListener('hashchange', () => {
    // If navigating away from home, optionally clear search
    const isHome = window.location.hash === '#/' || window.location.hash === '';
    if (!isHome) {
      searchInput.value = '';
      searchState.query = '';
      if (clearBtn) clearBtn.style.display = 'none';
    }
  });
}

// --- NEWSLETTER SUBSCRIPTION HANDLER ---
function initNewsletter() {
  const form = document.getElementById('newsletter-form');
  const emailInput = document.getElementById('newsletter-email');
  const successMsg = document.getElementById('newsletter-success');
  if (!form || !emailInput || !successMsg) return;

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = emailInput.value.trim();
    if (!email) return;

    const isNew = db.subscribeNewsletter(email);
    
    // Hide form, show success animations
    form.style.display = 'none';
    successMsg.style.display = 'flex';
    
    if (isNew) {
      showToast("Subscribed to newsletter!", "success");
    } else {
      showToast("You're already subscribed!", "info");
    }

    // Reset layout form state after delay
    setTimeout(() => {
      form.reset();
      form.style.display = 'flex';
      successMsg.style.display = 'none';
    }, 4500);
  });
}

// --- SOCIAL MEDIA LINKS LOGIC ---
function initSocialLinks() {
  const twitterLink = document.querySelector('.social-link-twitter');
  const githubLink = document.querySelector('.social-link-github');
  const dribbbleLink = document.querySelector('.social-link-dribbble');

  if (twitterLink) {
    twitterLink.addEventListener('click', () => showToast("Opening Twitter / X profile...", "info"));
  }
  if (githubLink) {
    githubLink.addEventListener('click', () => showToast("Opening GitHub repository...", "info"));
  }
  if (dribbbleLink) {
    dribbbleLink.addEventListener('click', () => showToast("Opening Dribbble portfolio...", "info"));
  }
}

// --- TOAST NOTIFICATION SYSTEM ---
export function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  // Icon resolution
  let iconSvg = '';
  if (type === 'success') {
    iconSvg = `
      <svg class="toast-icon-success" viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="3" fill="none">
        <polyline points="20 6 9 17 4 12"></polyline>
      </svg>
    `;
  } else if (type === 'error') {
    iconSvg = `
      <svg class="toast-icon-error" viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2.5" fill="none">
        <circle cx="12" cy="12" r="10"></circle>
        <line x1="12" y1="8" x2="12" y2="12"></line>
        <line x1="12" y1="16" x2="12.01" y2="16"></line>
      </svg>
    `;
  } else {
    // Info icon
    iconSvg = `
      <svg class="toast-icon-info" viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2.5" fill="none">
        <circle cx="12" cy="12" r="10"></circle>
        <line x1="12" y1="16" x2="12" y2="12"></line>
        <line x1="12" y1="8" x2="12.01" y2="8"></line>
      </svg>
    `;
  }

  toast.innerHTML = `
    ${iconSvg}
    <span>${message}</span>
  `;

  container.appendChild(toast);

  // Automatically fade and eject toast after 3 seconds
  setTimeout(() => {
    toast.classList.add('leaving');
    toast.addEventListener('transitionend', () => {
      toast.remove();
    });
  }, 3000);
}
