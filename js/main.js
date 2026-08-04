// ===========================================
// SCHOLAR - Main JavaScript
// ===========================================

document.addEventListener('DOMContentLoaded', function() {
    
    // ===========================================
    // Dark Mode Toggle
    // ===========================================
    const themeToggle = document.getElementById('themeToggle');
    const body = document.body;
    const root = document.documentElement;

    function getSavedTheme() {
        try {
            return localStorage.getItem('scholar-theme');
        } catch (error) {
            return null;
        }
    }

    function saveTheme(theme) {
        try {
            localStorage.setItem('scholar-theme', theme);
        } catch (error) {
            // Theme still toggles for the current page if storage is unavailable.
        }
    }

    function setTheme(isDark) {
        body.classList.toggle('dark-mode', isDark);
        root.classList.toggle('dark-mode', isDark);

        if (themeToggle) {
            themeToggle.setAttribute('aria-pressed', String(isDark));
            themeToggle.setAttribute('title', isDark ? 'Switch to light mode' : 'Switch to dark mode');
        }
    }

    const savedTheme = getSavedTheme();
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;

    if (savedTheme === 'dark') {
        setTheme(true);
    } else if (savedTheme === 'light') {
        setTheme(false);
    } else {
        setTheme(prefersDark);
    }

    if (themeToggle) {
        // Handle click
        themeToggle.addEventListener('click', function() {
            const isDark = !body.classList.contains('dark-mode');
            setTheme(isDark);
            saveTheme(isDark ? 'dark' : 'light');

            this.style.transform = 'rotate(180deg)';
            setTimeout(() => {
                this.style.transform = 'rotate(0deg)';
            }, 300);
        });
        
        // Handle keyboard accessibility
        themeToggle.addEventListener('keydown', function(e) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                this.click();
            }
        });
    }

    if (window.matchMedia) {
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
            if (!getSavedTheme()) {
                setTheme(e.matches);
            }
        });
    }
    // ===========================================
    // Mobile Menu Toggle
    // ===========================================
    const hamburger = document.querySelector('.hamburger');
    const navLinks = document.querySelector('.nav-links');
    
    if (hamburger) {
        hamburger.addEventListener('click', function() {
            this.classList.toggle('active');
            navLinks.classList.toggle('active');
        });
    }
    
    // Close mobile menu when clicking a link
    const navItems = document.querySelectorAll('.nav-links a');
    navItems.forEach(item => {
        item.addEventListener('click', () => {
            if (hamburger && hamburger.classList.contains('active')) {
                hamburger.classList.remove('active');
                navLinks.classList.remove('active');
            }
        });
    });
    
    // ===========================================
    // Navbar Scroll Effect
    // ===========================================
    const navbar = document.querySelector('.navbar');
    
    if (navbar) {
        window.addEventListener('scroll', () => {
            if (window.scrollY > 50) {
                navbar.classList.add('scrolled');
            } else {
                navbar.classList.remove('scrolled');
            }
        });
    }
    
    // ===========================================
    // Active Nav Link Highlighting
    // ===========================================
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';
    
    navItems.forEach(link => {
        const linkPage = link.getAttribute('href').split('/').pop();
        if (linkPage === currentPage) {
            link.classList.add('active');
        } else if (currentPage === '' && linkPage === 'index.html') {
            link.classList.add('active');
        }
    });
    
    // ===========================================
    // Fade-in Animation on Scroll
    // ===========================================
    const fadeElements = document.querySelectorAll('.fade-in');
    
    const fadeObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                fadeObserver.unobserve(entry.target);
            }
        });
    }, {
        threshold: 0.1,
        rootMargin: '0px 0px -50px 0px'
    });
    
    fadeElements.forEach(element => {
        fadeObserver.observe(element);
    });
    
    // ===========================================
    // Smooth Scroll for Anchor Links
    // ===========================================
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function(e) {
            const targetId = this.getAttribute('href');
            if (targetId === '#') return;
            
            const targetElement = document.querySelector(targetId);
            if (targetElement) {
                e.preventDefault();
                targetElement.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });
    
    // ===========================================
    // Copy Code Button
    // ===========================================
    const copyButtons = document.querySelectorAll('.copy-btn');
    
    copyButtons.forEach(button => {
        button.addEventListener('click', function() {
            const codeBlock = this.parentElement;
            const code = codeBlock.textContent.replace('Copy', '').trim();
            
            navigator.clipboard.writeText(code).then(() => {
                const originalText = this.textContent;
                this.textContent = 'Copied!';
                this.style.background = 'rgba(16, 185, 129, 0.2)';
                
                setTimeout(() => {
                    this.textContent = originalText;
                    this.style.background = 'rgba(255, 255, 255, 0.1)';
                }, 2000);
            }).catch(err => {
                console.error('Failed to copy:', err);
            });
        });
    });
    
    // ===========================================
    // Contact Form Handler
    // ===========================================
    const contactForm = document.getElementById('contactForm');
    
    if (contactForm) {
        contactForm.addEventListener('submit', function(e) {
            e.preventDefault();
            
            const formData = new FormData(this);
            const data = Object.fromEntries(formData.entries());
            
            let isValid = true;
            const requiredFields = this.querySelectorAll('[required]');
            
            requiredFields.forEach(field => {
                if (!field.value.trim()) {
                    isValid = false;
                    field.style.borderColor = 'var(--error)';
                } else {
                    field.style.borderColor = 'var(--border-muted)';
                }
            });
            
            if (!isValid) {
                showAlert('Please fill in all required fields.', 'error');
                return;
            }
            
            const emailField = this.querySelector('input[type="email"]');
            if (emailField && !isValidEmail(emailField.value)) {
                emailField.style.borderColor = 'var(--error)';
                showAlert('Please enter a valid email address.', 'error');
                return;
            }
            
            const submitBtn = this.querySelector('button[type="submit"]');
            const originalText = submitBtn.textContent;
            submitBtn.textContent = 'Sending...';
            submitBtn.disabled = true;
            
            setTimeout(() => {
                showAlert('Message sent successfully! We\'ll get back to you soon.', 'success');
                this.reset();
                submitBtn.textContent = originalText;
                submitBtn.disabled = false;
            }, 1500);
        });
    }
    
    // ===========================================
    // Auth Form Handling (if on login page)
    // ===========================================
    
    // Tab Switching
    const tabs = document.querySelectorAll('.auth-tab');
    const forms = document.querySelectorAll('.auth-form');
    
    tabs.forEach(tab => {
        tab.addEventListener('click', function() {
            const targetTab = this.dataset.tab;
            
            tabs.forEach(t => t.classList.remove('active'));
            this.classList.add('active');
            
            forms.forEach(form => {
                form.classList.remove('active');
                if (form.id === targetTab + 'Form') {
                    form.classList.add('active');
                }
            });
        });
    });
    
    // Password Toggle
    const passwordToggles = document.querySelectorAll('.password-toggle');
    
    passwordToggles.forEach(toggle => {
        toggle.addEventListener('click', function() {
            const targetId = this.dataset.target;
            const passwordInput = document.getElementById(targetId);
            
            if (passwordInput.type === 'password') {
                passwordInput.type = 'text';
                this.textContent = 'Hide';
            } else {
                passwordInput.type = 'password';
                this.textContent = 'Show';
            }
        });
    });
    
    // Password Strength Meter
    const signupPassword = document.getElementById('signupPassword');
    const strengthBar = document.getElementById('passwordStrengthBar');
    
    if (signupPassword && strengthBar) {
        signupPassword.addEventListener('input', function() {
            const password = this.value;
            const strength = checkPasswordStrength(password);
            
            strengthBar.className = 'password-strength-bar';
            
            if (password.length === 0) {
                strengthBar.style.width = '0';
            } else if (strength <= 2) {
                strengthBar.classList.add('strength-weak');
            } else if (strength <= 4) {
                strengthBar.classList.add('strength-fair');
            } else if (strength <= 6) {
                strengthBar.classList.add('strength-good');
            } else {
                strengthBar.classList.add('strength-strong');
            }
        });
    }
    
    // Login Form
    const loginForm = document.getElementById('loginForm');
    
    if (loginForm && !loginForm.dataset.scholarAuth) {
        loginForm.addEventListener('submit', function(e) {
            e.preventDefault();
            clearAuthErrors();
            
            const email = document.getElementById('loginEmail').value.trim();
            const password = document.getElementById('loginPassword').value;
            let isValid = true;
            
            if (!email) {
                showAuthError('loginEmailError', 'Email is required');
                document.getElementById('loginEmail').classList.add('error');
                isValid = false;
            } else if (!isValidEmail(email)) {
                showAuthError('loginEmailError', 'Please enter a valid email');
                document.getElementById('loginEmail').classList.add('error');
                isValid = false;
            }
            
            if (!password) {
                showAuthError('loginPasswordError', 'Password is required');
                document.getElementById('loginPassword').classList.add('error');
                isValid = false;
            }
            
            if (isValid) {
                const submitBtn = loginForm.querySelector('button[type="submit"]');
                submitBtn.textContent = 'Logging in...';
                submitBtn.disabled = true;
                
                setTimeout(() => {
                    showAuthAlert('loginAlert', 'Login successful! Redirecting...', 'success');
                    setTimeout(() => {
                        window.location.href = '../index.html';
                    }, 1500);
                }, 1000);
            }
        });
    }
    
    // Sign Up Form
    const signupForm = document.getElementById('signupForm');
    
    if (signupForm && !signupForm.dataset.scholarAuth) {
        signupForm.addEventListener('submit', function(e) {
            e.preventDefault();
            clearAuthErrors();
            
            const name = document.getElementById('signupName').value.trim();
            const email = document.getElementById('signupEmail').value.trim();
            const password = document.getElementById('signupPassword').value;
            const confirmPassword = document.getElementById('signupConfirmPassword').value;
            let isValid = true;
            
            if (!name || name.length < 2) {
                showAuthError('signupNameError', 'Full name is required (min 2 characters)');
                document.getElementById('signupName').classList.add('error');
                isValid = false;
            }
            
            if (!email || !isValidEmail(email)) {
                showAuthError('signupEmailError', 'Please enter a valid email');
                document.getElementById('signupEmail').classList.add('error');
                isValid = false;
            }
            
            if (!password || password.length < 8) {
                showAuthError('signupPasswordError', 'Password must be at least 8 characters');
                document.getElementById('signupPassword').classList.add('error');
                isValid = false;
            }
            
            if (password !== confirmPassword) {
                showAuthError('signupConfirmPasswordError', 'Passwords do not match');
                document.getElementById('signupConfirmPassword').classList.add('error');
                isValid = false;
            }
            
            if (isValid) {
                const submitBtn = signupForm.querySelector('button[type="submit"]');
                submitBtn.textContent = 'Creating Account...';
                submitBtn.disabled = true;
                
                setTimeout(() => {
                    showAuthAlert('signupAlert', 'Account created successfully!', 'success');
                    setTimeout(() => {
                        window.location.href = '../index.html';
                    }, 1500);
                }, 1000);
            }
        });
    }
    
    // Clear input errors on focus
    document.querySelectorAll('input').forEach(input => {
        input.addEventListener('focus', function() {
            this.classList.remove('error');
            const errorDiv = document.getElementById(this.id + 'Error');
            if (errorDiv) {
                errorDiv.classList.remove('show');
                errorDiv.textContent = '';
            }
        });
    });
    
    // ===========================================
    // Helper Functions
    // ===========================================
    function showAlert(message, type) {
        const existingAlert = document.querySelector('.alert');
        if (existingAlert) {
            existingAlert.remove();
        }
        
        const alert = document.createElement('div');
        alert.className = `alert alert-${type} fade-in visible`;
        alert.textContent = message;
        
        const form = document.getElementById('contactForm');
        if (form) {
            form.insertBefore(alert, form.firstChild);
            
            setTimeout(() => {
                alert.style.opacity = '0';
                alert.style.transition = 'opacity 0.3s ease';
                setTimeout(() => alert.remove(), 300);
            }, 5000);
        }
    }
    
    function showAuthError(elementId, message) {
        const errorElement = document.getElementById(elementId);
        if (errorElement) {
            errorElement.textContent = message;
            errorElement.classList.add('show');
        }
    }
    
    function clearAuthErrors() {
        document.querySelectorAll('.error-message').forEach(el => {
            el.classList.remove('show');
            el.textContent = '';
        });
        document.querySelectorAll('input.error').forEach(el => {
            el.classList.remove('error');
        });
    }
    
    function showAuthAlert(containerId, message, type) {
        const container = document.getElementById(containerId);
        if (container) {
            container.innerHTML = '';
            const alert = document.createElement('div');
            alert.className = `alert alert-${type}`;
            alert.textContent = message;
            container.appendChild(alert);
            
            setTimeout(() => {
                alert.style.opacity = '0';
                alert.style.transition = 'opacity 0.3s ease';
                setTimeout(() => alert.remove(), 300);
            }, 3000);
        }
    }
    
    function isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }
    
    function checkPasswordStrength(password) {
        let strength = 0;
        if (password.length >= 8) strength++;
        if (password.length >= 12) strength++;
        if (/[a-z]/.test(password)) strength++;
        if (/[A-Z]/.test(password)) strength++;
        if (/[0-9]/.test(password)) strength++;
        if (/[^A-Za-z0-9]/.test(password)) strength++;
        if (/[!@#$%^&*(),.?":{}|<>]/.test(password)) strength++;
        return strength;
    }
});

// Console Welcome Message
console.log('%c[SCHOLAR PROTOCOL] %c v1.0.0',
    'color: #CDFF50; font-size: 16px; font-weight: bold; background: #0A0A0A; padding: 4px;',
    'color: #666666;'
);
console.log('%cAutonomous research agent for raw knowledge discovery.', 'color: #F5F5F0; background: #0A0A0A; padding: 2px;');
console.log('%cDark mode supported.', 'color: #AAAAAA;');
