/* Agentic AI Visual Theme Injector
 * Applies futuristic styling to all pages dynamically
 * Uses Gemini-generated agentic images for key sections
 */

(function() {
  'use strict';

  // Hero image mappings per page
  const HERO_IMAGES = {
    'index.html': 'img/agentic/agentic-cloud-infrastructure.png',
    'agentic-ai.html': 'img/agentic/agentic-ai-agentic.png',
    'n8n.html': 'img/agentic/agentic-automation-pipeline.png',
    'services.html': 'img/agentic/agentic-website-dev.png',
    'pricing.html': 'img/agentic/agentic-data-analytics.png',
    'author.html': 'img/agentic/agentic-noc-monitoring.png',
    'marketing-automation.html': 'img/agentic/agentic-marketing-automation.png',
    'website-dev.html': 'img/agentic/agentic-website-dev.png',
    'cloud-infrastructure.html': 'img/agentic/agentic-cloud-infrastructure.png',
    'data-analytics.html': 'img/agentic/agentic-data-analytics.png',
    'automation-pipeline.html': 'img/agentic/agentic-automation-pipeline.png',
    'mobile-app.html': 'img/agentic/agentic-mobile-app.png',
    'security.html': 'img/agentic/agentic-soc-analysis.png',
    'noc.html': 'img/agentic/agentic-noc-monitoring.png',
    };

  // CSS variables for futuristic dark theme
  const CSS_VARS = `
    --agentic-bg: #05050a;
    --agentic-bg-card: #0d0d14;
    --agentic-bg-hover: #151520;
    --agentic-text: #e0e0f0;
    --agentic-text-muted: #8a8aa8;
    --agentic-border: #1e1e35;
    --agentic-teal: #00d4e1;
    --agentic-forest: #00a86b;
    --agentic-accent: #ff6b6b;
    --agentic-glow: 0 0 8px rgba(0,212,225,0.3), 0 0 16px rgba(0,212,225,0.2);
  `;

  // Apply dark futuristic background
  function applyBackground() {
    const style = document.createElement('style');
    style.textContent = `
      :root { ${CSS_VARS} }
      body { 
        background: var(--agentic-bg) !important; 
        color: var(--agentic-text) !important;
        font-family: 'Roboto', system-ui, sans-serif !important;
      }
      .tile, .card, .hero, .section {
        background: var(--agentic-bg-card) !important;
        border: 1px solid var(--agentic-border) !important;
        box-shadow: var(--agentic-glow) !important;
      }
    `;
    document.head.appendChild(style);
  }

  // Replace hero images with Gemini-generated ones
  function applyHeroImages() {
    const pageName = window.location.pathname.split('/').pop() || 'index.html';
    const heroImg = HERO_IMAGES[pageName];

    if (heroImg) {
      // Find all hero images in the page
      const heroes = document.querySelectorAll('img[src*="hero-dark-"], .hero img, .hero-img img');
      heroes.forEach(img => {
        const basePath = img.src.split('/').slice(0, -1).join('/');
        img.src = heroImg;
        img.dataset.originalSrc = img.src;
        img.classList.add('agentic-hero');
      });
    }
  }

  // Add glow effect to images
  function applyImageGlow() {
    document.querySelectorAll('img').forEach(img => {
      if (!img.classList.contains('agentic-hero')) {
        img.style.transition = 'filter 0.3s, transform 0.3s';
        img.addEventListener('mouseenter', () => {
          img.style.filter = 'drop-shadow(0 0 8px var(--agentic-teal)) drop-shadow(0 0 16px var(--agentic-teal))';
        });
        img.addEventListener('mouseleave', () => {
          img.style.filter = 'none';
        });
      }
    });
  }

  // Apply agentic styles to buttons
  function applyButtonStyle() {
    document.querySelectorAll('a.btn, .btn-primary, button').forEach(btn => {
      btn.style.background = 'var(--agentic-teal)';
      btn.style.color = '#000';
      btn.style.border = 'none';
      btn.style.boxShadow = 'var(--agentic-glow)';
      btn.style.transition = 'all 0.2s';
      btn.addEventListener('mouseenter', () => {
        btn.style.transform = 'translateY(-2px)';
        btn.style.boxShadow = '0 0 16px rgba(0,212,225,0.5)';
      });
      btn.addEventListener('mouseleave', () => {
        btn.style.transform = 'translateY(0)';
        btn.style.boxShadow = 'var(--agentic-glow)';
      });
    });
  }

  // Initialize on DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  function init() {
    applyBackground();
    applyHeroImages();
    applyImageGlow();
    applyButtonStyle();
  }
})();