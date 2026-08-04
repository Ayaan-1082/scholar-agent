(function () {
    'use strict';

    const USER_KEY = 'scholar-users-v1';
    const SESSION_KEY = 'scholar-session-v1';
    const SESSION_DURATION_MS = 8 * 60 * 60 * 1000;
    const DECAY_PER_DAY = 0.6;
    const STOP_WORDS = new Set([
        'the', 'and', 'for', 'that', 'with', 'this', 'from', 'have', 'are', 'was', 'were', 'into', 'about',
        'which', 'when', 'then', 'than', 'they', 'their', 'there', 'these', 'those', 'will', 'can', 'could',
        'would', 'should', 'because', 'while', 'where', 'what', 'how', 'why', 'not', 'but', 'you', 'your',
        'our', 'has', 'had', 'been', 'being', 'after', 'before', 'over', 'under', 'more', 'most', 'less'
    ]);

    const qs = (selector, root = document) => root.querySelector(selector);
    const qsa = (selector, root = document) => Array.from(root.querySelectorAll(selector));

    function readJson(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (error) {
            return fallback;
        }
    }

    function writeJson(key, value) {
        localStorage.setItem(key, JSON.stringify(value));
    }

    function uid(prefix) {
        return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    }

    function nowIso() {
        return new Date().toISOString();
    }

    function clamp(value, min = 0, max = 100) {
        return Math.max(min, Math.min(max, Math.round(value)));
    }

    function normalize(text) {
        return text.toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').replace(/\s+/g, ' ').trim();
    }

    function hashPassword(password) {
        let hash = 2166136261;
        const text = `scholar-static-demo:${password}`;
        for (let i = 0; i < text.length; i += 1) {
            hash ^= text.charCodeAt(i);
            hash = Math.imul(hash, 16777619);
        }
        return (hash >>> 0).toString(16);
    }

    function tokenPayload(userId, email) {
        const issuedAt = Date.now();
        const expiresAt = issuedAt + SESSION_DURATION_MS;
        return { userId, email, issuedAt, expiresAt, tokenId: uid('session') };
    }

    function encodeToken(payload) {
        return btoa(JSON.stringify(payload)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
    }

    function getUsers() {
        return readJson(USER_KEY, []);
    }

    function saveUsers(users) {
        writeJson(USER_KEY, users);
    }

    function createSession(user) {
        const payload = tokenPayload(user.id, user.email);
        const session = { token: encodeToken(payload), ...payload };
        writeJson(SESSION_KEY, session);
        return session;
    }

    function getSession() {
        const session = readJson(SESSION_KEY, null);
        if (!session || !session.expiresAt || Date.now() > session.expiresAt) {
            localStorage.removeItem(SESSION_KEY);
            return null;
        }
        return session;
    }

    function getCurrentUser() {
        const session = getSession();
        if (!session) return null;
        return getUsers().find((user) => user.id === session.userId) || null;
    }

    function stateKey(userId) {
        return `scholar-state-v1:${userId}`;
    }

    function defaultState() {
        return {
            topics: [],
            activeTopicId: null,
            sources: [],
            decisions: [],
            jobs: [],
            notifications: []
        };
    }

    function getState(userId) {
        const state = readJson(stateKey(userId), defaultState());
        return { ...defaultState(), ...state };
    }

    function saveState(userId, state) {
        writeJson(stateKey(userId), state);
    }

    function passwordScore(password) {
        let score = 0;
        if (password.length >= 8) score += 1;
        if (password.length >= 12) score += 1;
        if (/[a-z]/.test(password)) score += 1;
        if (/[A-Z]/.test(password)) score += 1;
        if (/[0-9]/.test(password)) score += 1;
        if (/[^A-Za-z0-9]/.test(password)) score += 1;
        return score;
    }

    function passwordError(password) {
        if (password.length < 8) return 'Password must be at least 8 characters.';
        if (passwordScore(password) < 4) return 'Use a mix of letters, numbers, and symbols.';
        return '';
    }

    function showInlineAlert(container, message, type) {
        if (!container) return;
        container.innerHTML = '';
        const alert = document.createElement('div');
        alert.className = `alert alert-${type}`;
        alert.textContent = message;
        container.appendChild(alert);
    }

    function setFieldError(id, message) {
        const input = qs(`#${id}`);
        const error = qs(`#${id}Error`);
        if (input) input.classList.toggle('error', Boolean(message));
        if (error) {
            error.textContent = message;
            error.classList.toggle('show', Boolean(message));
        }
    }

    function clearAuthErrors() {
        qsa('.error-message').forEach((item) => {
            item.textContent = '';
            item.classList.remove('show');
        });
        qsa('input.error').forEach((item) => item.classList.remove('error'));
        qsa('[id$="Alert"]').forEach((item) => { item.innerHTML = ''; });
    }

    function initAuthPage() {
        const loginForm = qs('#loginForm');
        const signupForm = qs('#signupForm');
        if (!loginForm || !signupForm) return;

        loginForm.dataset.scholarAuth = 'true';
        signupForm.dataset.scholarAuth = 'true';

        if (getCurrentUser()) {
            window.location.href = 'dashboard.html';
            return;
        }

        qsa('.auth-tab').forEach((tab) => {
            tab.addEventListener('click', () => {
                clearAuthErrors();
                const target = tab.dataset.tab;
                qsa('.auth-tab').forEach((item) => item.classList.toggle('active', item === tab));
                qsa('.auth-form').forEach((form) => form.classList.toggle('active', form.id === `${target}Form`));
            });
        });

        qsa('.password-toggle').forEach((toggle) => {
            toggle.addEventListener('click', () => {
                const input = qs(`#${toggle.dataset.target}`);
                if (!input) return;
                const visible = input.type === 'text';
                input.type = visible ? 'password' : 'text';
                toggle.textContent = visible ? 'Show' : 'Hide';
            });
        });

        const strengthInput = qs('#signupPassword');
        const strengthBar = qs('#passwordStrengthBar');
        if (strengthInput && strengthBar) {
            strengthInput.addEventListener('input', () => {
                const score = passwordScore(strengthInput.value);
                strengthBar.className = 'password-strength-bar';
                if (!strengthInput.value) strengthBar.style.width = '0';
                else if (score <= 2) strengthBar.classList.add('strength-weak');
                else if (score <= 3) strengthBar.classList.add('strength-fair');
                else if (score <= 5) strengthBar.classList.add('strength-good');
                else strengthBar.classList.add('strength-strong');
            });
        }

        loginForm.addEventListener('submit', (event) => {
            event.preventDefault();
            clearAuthErrors();
            const email = qs('#loginEmail').value.trim().toLowerCase();
            const password = qs('#loginPassword').value;
            let valid = true;
            if (!/^\S+@\S+\.\S+$/.test(email)) {
                setFieldError('loginEmail', 'Enter a valid email address.');
                valid = false;
            }
            if (!password) {
                setFieldError('loginPassword', 'Password is required.');
                valid = false;
            }
            if (!valid) return;

            const user = getUsers().find((item) => item.email === email && item.passwordHash === hashPassword(password));
            if (!user) {
                showInlineAlert(qs('#loginAlert'), 'No account matched that email and password.', 'error');
                return;
            }
            createSession(user);
            showInlineAlert(qs('#loginAlert'), 'Login successful. Opening your dashboard...', 'success');
            setTimeout(() => { window.location.href = 'dashboard.html'; }, 500);
        });

        signupForm.addEventListener('submit', (event) => {
            event.preventDefault();
            clearAuthErrors();
            const name = qs('#signupName').value.trim();
            const email = qs('#signupEmail').value.trim().toLowerCase();
            const password = qs('#signupPassword').value;
            const confirm = qs('#signupConfirmPassword').value;
            let valid = true;

            if (name.length < 2) {
                setFieldError('signupName', 'Enter at least 2 characters.');
                valid = false;
            }
            if (!/^\S+@\S+\.\S+$/.test(email)) {
                setFieldError('signupEmail', 'Enter a valid email address.');
                valid = false;
            }
            const passwordMessage = passwordError(password);
            if (passwordMessage) {
                setFieldError('signupPassword', passwordMessage);
                valid = false;
            }
            if (password !== confirm) {
                setFieldError('signupConfirmPassword', 'Passwords do not match.');
                valid = false;
            }
            const users = getUsers();
            if (users.some((user) => user.email === email)) {
                setFieldError('signupEmail', 'An account already exists for this email.');
                valid = false;
            }
            if (!valid) return;

            const user = { id: uid('user'), name, email, passwordHash: hashPassword(password), createdAt: nowIso() };
            users.push(user);
            saveUsers(users);
            createSession(user);
            showInlineAlert(qs('#signupAlert'), 'Account created. Opening your dashboard...', 'success');
            setTimeout(() => { window.location.href = 'dashboard.html'; }, 500);
        });
    }

    function emptyTopic(name) {
        return {
            id: uid('topic'),
            name,
            createdAt: nowIso(),
            updatedAt: nowIso(),
            lastDecayAt: nowIso(),
            subtopics: [],
            conflicts: []
        };
    }

    function topicMastery(topic) {
        if (!topic.subtopics.length) return 0;
        return clamp(topic.subtopics.reduce((sum, item) => sum + item.confidence, 0) / topic.subtopics.length);
    }

    function confidenceClass(confidence) {
        if (confidence < 40) return 'weak';
        if (confidence < 70) return 'partial';
        return 'strong';
    }

    function extractTerms(text, fallbackName) {
        const normalized = normalize(text || fallbackName || '');
        const words = normalized.split(' ').filter((word) => word.length > 3 && !STOP_WORDS.has(word));
        const phrases = [];
        for (let i = 0; i < words.length; i += 1) {
            if (words[i + 1]) phrases.push(`${words[i]} ${words[i + 1]}`);
            phrases.push(words[i]);
        }
        const counts = new Map();
        phrases.forEach((phrase) => counts.set(phrase, (counts.get(phrase) || 0) + 1));
        return Array.from(counts.entries())
            .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)
            .slice(0, 8)
            .map(([term, count]) => ({ term, label: titleCase(term), count }));
    }

    function titleCase(text) {
        return text.replace(/\b\w/g, (match) => match.toUpperCase());
    }

    function splitSentences(text) {
        return (text || '').split(/[.!?\n]+/).map((item) => item.trim()).filter(Boolean);
    }

    function isNegative(sentence) {
        return /\b(no|not|never|without|false|incorrect|disagree|contradict|fails?|failed|cannot|can't|isn't|doesn't|lowers?|reduces?)\b/i.test(sentence);
    }

    function summarizeText(text) {
        const sentence = splitSentences(text)[0] || text || '';
        return sentence.length > 140 ? `${sentence.slice(0, 137)}...` : sentence;
    }

    function sourceTextFromForm() {
        const text = qs('#sourceText').value.trim();
        const url = qs('#sourceUrl').value.trim();
        return { text, url };
    }

    function titleFromUrl(url) {
        try {
            return new URL(url).hostname;
        } catch (error) {
            return 'Article link';
        }
    }

    function createDecision(topic, source, updates, conflicts, decayCount) {
        const changed = updates.length ? updates.map((item) => `${item.label} to ${item.confidence}%`).join(', ') : 'no subtopics';
        const conflictText = conflicts.length ? ` Conflicts flagged: ${conflicts.map((item) => item.label).join(', ')}.` : '';
        const decayText = decayCount ? ` Applied time decay to ${decayCount} stale subtopic(s).` : '';
        return {
            id: uid('decision'),
            topicId: topic.id,
            sourceId: source ? source.id : null,
            timestamp: nowIso(),
            title: source ? `Processed ${source.title}` : `Reviewed ${topic.name}`,
            justification: `The agent ingested the source, extracted candidate subtopics, updated weighted confidence scores for ${changed}, checked new claims against high-confidence beliefs, and refreshed the knowledge map.${conflictText}${decayText}`
        };
    }

    function applyConfidenceDecay(topic) {
        const last = new Date(topic.lastDecayAt || topic.updatedAt || topic.createdAt).getTime();
        const days = Math.max(0, (Date.now() - last) / 86400000);
        if (days < 0.02) return 0;
        let changed = 0;
        topic.subtopics.forEach((subtopic) => {
            const revisited = new Date(subtopic.lastRevisitedAt || topic.createdAt).getTime();
            const staleDays = Math.max(0, (Date.now() - revisited) / 86400000);
            if (staleDays >= 1 && subtopic.confidence > 5) {
                subtopic.confidence = clamp(subtopic.confidence - staleDays * DECAY_PER_DAY);
                changed += 1;
            }
        });
        topic.lastDecayAt = nowIso();
        return changed;
    }

    function processSource(state, topic, source) {
        const extracted = extractTerms(`${source.text} ${source.url}`, topic.name);
        if (!extracted.length) {
            source.status = 'failed';
            source.error = 'No usable claims or subtopics were found.';
            state.notifications.unshift({ id: uid('note'), type: 'error', message: source.error, timestamp: nowIso() });
            return;
        }

        const sentences = splitSentences(source.text || source.url || topic.name);
        const updates = [];
        const conflicts = [];

        extracted.forEach((item) => {
            const claimSentence = sentences.find((sentence) => normalize(sentence).includes(item.term.split(' ')[0])) || summarizeText(source.text || source.url);
            const negative = isNegative(claimSentence);
            let existing = topic.subtopics.find((subtopic) => normalize(subtopic.label) === normalize(item.label));
            if (!existing) {
                existing = {
                    id: uid('subtopic'),
                    label: item.label,
                    confidence: clamp(22 + item.count * 12),
                    evidenceCount: 0,
                    stance: negative ? 'negative' : 'positive',
                    lastClaim: claimSentence,
                    lastRevisitedAt: nowIso(),
                    updatedAt: nowIso(),
                    conflict: false
                };
                topic.subtopics.push(existing);
            }

            const contradicts = existing.evidenceCount > 0 && existing.confidence >= 70 && existing.stance !== (negative ? 'negative' : 'positive');
            if (contradicts) {
                existing.confidence = clamp(existing.confidence - 18);
                existing.conflict = true;
                conflicts.push({ label: existing.label, claim: claimSentence });
            } else {
                const incoming = clamp(35 + item.count * 10 + Math.min(20, source.text.length / 80));
                existing.confidence = clamp(((existing.confidence * existing.evidenceCount) + incoming) / (existing.evidenceCount + 1));
                existing.conflict = false;
                existing.stance = negative ? 'negative' : 'positive';
            }

            existing.evidenceCount += 1;
            existing.lastClaim = claimSentence;
            existing.lastRevisitedAt = nowIso();
            existing.updatedAt = nowIso();
            updates.push({ label: existing.label, confidence: existing.confidence });
        });

        const decayCount = applyConfidenceDecay(topic);
        topic.conflicts = conflicts.map((item) => ({ ...item, timestamp: nowIso(), sourceId: source.id }));
        topic.updatedAt = nowIso();
        source.status = 'processed';
        source.processedAt = nowIso();
        state.decisions.unshift(createDecision(topic, source, updates, conflicts, decayCount));
        state.notifications.unshift({ id: uid('note'), type: conflicts.length ? 'warning' : 'success', message: conflicts.length ? 'Source processed with contradictions flagged.' : 'Source processed and belief state updated.', timestamp: nowIso() });
    }

    function renderDashboard(user, state) {
        const topicList = qs('#topicList');
        const activeTopic = state.topics.find((topic) => topic.id === state.activeTopicId) || state.topics[0] || null;
        if (activeTopic && state.activeTopicId !== activeTopic.id) state.activeTopicId = activeTopic.id;

        qs('#currentUserName').textContent = user.name;
        qs('#sessionExpiry').textContent = new Date(getSession().expiresAt).toLocaleString();
        qs('#topicCount').textContent = state.topics.length;
        qs('#sourceCount').textContent = state.sources.length;
        qs('#decisionCount').textContent = state.decisions.length;
        qs('#averageMastery').textContent = state.topics.length ? `${topicMastery({ subtopics: state.topics.flatMap((topic) => topic.subtopics) })}%` : '0%';

        topicList.innerHTML = '';
        if (!state.topics.length) {
            topicList.innerHTML = '<p class="empty-state">Create a topic, then ingest a source to build the knowledge map.</p>';
        } else {
            state.topics.forEach((topic) => {
                const button = document.createElement('button');
                button.type = 'button';
                button.className = `topic-row ${topic.id === state.activeTopicId ? 'active' : ''}`;
                button.innerHTML = `<span>${topic.name}</span><strong>${topicMastery(topic)}%</strong>`;
                button.addEventListener('click', () => {
                    state.activeTopicId = topic.id;
                    saveState(user.id, state);
                    renderDashboard(user, state);
                });
                topicList.appendChild(button);
            });
        }

        qs('#activeTopicTitle').textContent = activeTopic ? activeTopic.name : 'No active topic';
        qs('#activeTopicMeta').textContent = activeTopic ? `${activeTopic.subtopics.length} subtopics · ${topicMastery(activeTopic)}% mastery` : 'Add a topic to begin.';
        renderKnowledgeMap(activeTopic);
        renderConflicts(activeTopic);
        renderSources(state, activeTopic);
        renderDecisions(state, activeTopic);
        renderNotifications(state);
    }

    function renderKnowledgeMap(topic) {
        const map = qs('#knowledgeMap');
        map.innerHTML = '';
        if (!topic || !topic.subtopics.length) {
            map.innerHTML = '<div class="empty-state">No subtopics yet. Ingest pasted notes, upload a text file, or add an article link to start the first agent cycle.</div>';
            return;
        }
        topic.subtopics
            .slice()
            .sort((a, b) => a.confidence - b.confidence)
            .forEach((subtopic) => {
                const level = confidenceClass(subtopic.confidence);
                const card = document.createElement('div');
                card.className = `knowledge-item ${level} ${subtopic.conflict ? 'conflict' : ''}`;
                card.innerHTML = `
                    <div class="knowledge-row"><strong>${subtopic.label}</strong><span>${subtopic.confidence}%</span></div>
                    <div class="confidence-track"><div class="confidence-fill" style="width:${subtopic.confidence}%"></div></div>
                    <p>${subtopic.conflict ? 'Contradiction flagged. Add a tie-breaking source.' : subtopic.lastClaim || 'Awaiting evidence.'}</p>
                `;
                map.appendChild(card);
            });
    }

    function renderConflicts(topic) {
        const panel = qs('#conflictPanel');
        panel.innerHTML = '';
        if (!topic || !topic.conflicts.length) {
            panel.innerHTML = '<p>No active contradictions for this topic.</p>';
            return;
        }
        topic.conflicts.forEach((conflict) => {
            const item = document.createElement('div');
            item.className = 'conflict-item';
            item.innerHTML = `<strong>${conflict.label}</strong><p>${conflict.claim}</p>`;
            panel.appendChild(item);
        });
    }

    function renderSources(state, topic) {
        const list = qs('#sourceList');
        list.innerHTML = '';
        const sources = topic ? state.sources.filter((source) => source.topicId === topic.id) : [];
        if (!sources.length) {
            list.innerHTML = '<p class="empty-state">No sources ingested for this topic.</p>';
            return;
        }
        sources.slice(0, 8).forEach((source) => {
            const item = document.createElement('div');
            item.className = `source-item ${source.status}`;
            item.innerHTML = `<strong>${source.title}</strong><span>${source.type} · ${source.status}</span><p>${source.error || summarizeText(source.text || source.url)}</p>`;
            list.appendChild(item);
        });
    }

    function renderDecisions(state, topic) {
        const list = qs('#decisionLog');
        list.innerHTML = '';
        const decisions = topic ? state.decisions.filter((decision) => decision.topicId === topic.id) : [];
        if (!decisions.length) {
            list.innerHTML = '<p class="empty-state">No decision cycles logged yet.</p>';
            return;
        }
        decisions.slice(0, 10).forEach((decision) => {
            const item = document.createElement('div');
            item.className = 'decision-item';
            item.innerHTML = `<time>${new Date(decision.timestamp).toLocaleString()}</time><strong>${decision.title}</strong><p>${decision.justification}</p>`;
            list.appendChild(item);
        });
    }

    function renderNotifications(state) {
        const list = qs('#notificationList');
        list.innerHTML = '';
        state.notifications.slice(0, 3).forEach((note) => {
            const item = document.createElement('div');
            item.className = `notification ${note.type}`;
            item.textContent = note.message;
            list.appendChild(item);
        });
    }

    function initDashboardPage() {
        const user = getCurrentUser();
        if (!user) {
            window.location.href = 'login.html';
            return;
        }
        let state = getState(user.id);
        state.topics.forEach(applyConfidenceDecay);
        saveState(user.id, state);
        renderDashboard(user, state);

        qs('#logoutBtn').addEventListener('click', () => {
            localStorage.removeItem(SESSION_KEY);
            window.location.href = 'login.html';
        });

        qs('#topicForm').addEventListener('submit', (event) => {
            event.preventDefault();
            const input = qs('#topicName');
            const name = input.value.trim();
            if (!name) return;
            const topic = emptyTopic(name);
            state.topics.unshift(topic);
            state.activeTopicId = topic.id;
            state.decisions.unshift({ id: uid('decision'), topicId: topic.id, sourceId: null, timestamp: nowIso(), title: `Started ${topic.name}`, justification: 'The agent created a user-scoped topic and initialized an empty belief state. Source ingestion is required before confidence scores can be calculated.' });
            input.value = '';
            saveState(user.id, state);
            renderDashboard(user, state);
        });

        qs('#sourceFile').addEventListener('change', (event) => {
            const file = event.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => { qs('#sourceText').value = String(reader.result || ''); };
            reader.readAsText(file);
        });

        qs('#sourceForm').addEventListener('submit', (event) => {
            event.preventDefault();
            const topic = state.topics.find((item) => item.id === state.activeTopicId);
            if (!topic) {
                state.notifications.unshift({ id: uid('note'), type: 'error', message: 'Create a topic before ingesting a source.', timestamp: nowIso() });
                saveState(user.id, state);
                renderDashboard(user, state);
                return;
            }
            const { text, url } = sourceTextFromForm();
            if (!text && !url) {
                state.notifications.unshift({ id: uid('note'), type: 'error', message: 'Paste text, upload notes, or enter an article link.', timestamp: nowIso() });
                saveState(user.id, state);
                renderDashboard(user, state);
                return;
            }
            const title = qs('#sourceTitle').value.trim() || (url ? titleFromUrl(url) : 'Pasted notes');
            const source = { id: uid('source'), topicId: topic.id, title, type: url ? 'article link' : 'text note', text, url, status: 'queued', createdAt: nowIso() };
            state.sources.unshift(source);
            state.jobs.unshift({ id: uid('job'), sourceId: source.id, status: 'queued', createdAt: nowIso() });
            saveState(user.id, state);
            renderDashboard(user, state);

            setTimeout(() => {
                state = getState(user.id);
                const freshTopic = state.topics.find((item) => item.id === source.topicId);
                const freshSource = state.sources.find((item) => item.id === source.id);
                const job = state.jobs.find((item) => item.sourceId === source.id);
                if (!freshTopic || !freshSource) return;
                freshSource.status = 'processing';
                if (job) job.status = 'processing';
                processSource(state, freshTopic, freshSource);
                if (job) {
                    job.status = freshSource.status === 'failed' ? 'failed' : 'complete';
                    job.finishedAt = nowIso();
                }
                saveState(user.id, state);
                renderDashboard(user, state);
            }, 500);

            qs('#sourceForm').reset();
        });
    }

    document.addEventListener('DOMContentLoaded', () => {
        if (document.body.dataset.page === 'auth') initAuthPage();
        if (document.body.dataset.page === 'dashboard') initDashboardPage();
    });
})();


