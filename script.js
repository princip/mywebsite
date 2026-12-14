// --- script.js - Enhanced with Analytics & Captcha ---

// =======================================================================
// === ANALYTICS SYSTEM (Server-Side) ===
// =======================================================================

const Analytics = {
    sessionId: null,
    analyticsEndpoint: 'https://data-sync.louiloui.workers.dev',
    currentTrack: null,
    trackStartTime: null,
    
    progressMilestones: [25, 50, 75],
    milestonesSent: new Set(),

    init() {
        // Generate a session ID
        this.sessionId = 'session_' + Date.now() + '_' + Math.random().toString(36).slice(2, 11);

        // If the visitor leaves mid-track, still record how far they listened
        window.addEventListener('pagehide', () => this.flushCurrentTrack());
    },

    async track(eventName, eventData = {}, { keepalive = false } = {}) {
        const event = {
            session: this.sessionId,
            event: eventName,
            data: eventData,
            timestamp: Date.now()
        };

        // Send to server ("keepalive" lets the request finish while the page closes)
        try {
            await fetch(this.analyticsEndpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(event),
                keepalive
            });
        } catch (error) {
            console.warn('Failed to send analytics:', error);
        }
    },

    // One progress event at 25%, 50% and 75% of each track (instead of every 5 seconds)
    checkProgress(trackTitle, percentageListened, duration, currentTime) {
        this.progressMilestones.forEach((milestone) => {
            if (percentageListened >= milestone && !this.milestonesSent.has(milestone)) {
                this.milestonesSent.add(milestone);
                this.trackProgress(trackTitle, milestone, duration, currentTime);
            }
        });
    },

    flushCurrentTrack() {
        if (!this.currentTrack || !state.player || !(state.player.duration > 0)) return;
        const percentageListened = (state.player.currentTime / state.player.duration) * 100;
        const playDuration = this.trackStartTime ? (Date.now() - this.trackStartTime) / 1000 : 0;
        this.track('track_completion', {
            trackTitle: this.currentTrack,
            percentageListened,
            playDuration,
            leftPage: true
        }, { keepalive: true });
        this.currentTrack = null;
        this.trackStartTime = null;
    },
    
    // Track audio playback
    trackPlay(trackTitle, trackIndex) {
        // A new track (not a resume after pause) starts its milestones afresh
        if (this.currentTrack !== trackTitle) this.milestonesSent = new Set();
        this.currentTrack = trackTitle;
        this.trackStartTime = this.trackStartTime || Date.now();

        this.track('track_play', {
            trackTitle,
            trackIndex
        });
    },
    
    trackProgress(trackTitle, percentageListened, duration, currentTime) {
        this.track('track_progress', {
            trackTitle,
            percentageListened,
            duration,
            currentTime
        });
    },
    
    trackCompletion(trackTitle, percentageListened) {
        const playDuration = this.trackStartTime 
            ? (Date.now() - this.trackStartTime) / 1000 
            : 0;
        
        this.track('track_completion', {
            trackTitle,
            percentageListened,
            playDuration
        });
        
        this.currentTrack = null;
        this.trackStartTime = null;
    }
};

// =======================================================================
// === CAPTCHA SYSTEM (maths question, used until Turnstile is switched on) ===
// =======================================================================

const Captcha = {
    answer: null,
    
    generate() {
        const num1 = Math.floor(Math.random() * 10) + 1;
        const num2 = Math.floor(Math.random() * 10) + 1;
        const operators = ['+', '-'];
        const operator = operators[Math.floor(Math.random() * operators.length)];
        
        // Ensure subtraction never gives negative results
        let finalNum1, finalNum2;
        if (operator === '-') {
            finalNum1 = Math.max(num1, num2);
            finalNum2 = Math.min(num1, num2);
        } else {
            finalNum1 = num1;
            finalNum2 = num2;
        }
        
        this.answer = operator === '+' ? finalNum1 + finalNum2 : finalNum1 - finalNum2;
        
        const captchaInput = document.getElementById('captcha');
        if (captchaInput) {
            captchaInput.placeholder = `What is ${finalNum1} ${operator} ${finalNum2}?`;
        }
        
        return this.answer;
    },
    
    validate(userAnswer) {
        const parsed = parseInt(userAnswer);
        return !isNaN(parsed) && parsed === this.answer;
    },
    
    reset() {
        const captchaInput = document.getElementById('captcha');
        if (captchaInput) {
            captchaInput.value = '';
        }
        this.generate();
    }
};
// --- CONFIGURATION ---
const CONFIG = {
    INITIAL_REVEAL_RADIUS: 100,
    MAX_REVEAL_RADIUS_MULTIPLIER: 1.2,
    MIN_REVEAL_RADIUS_MULTIPLIER: 0.05,
    BUBBLE_RESIZE_SENSITIVITY: 0.3,
    BUBBLE_SIZE_LERP_SPEED: 0.08,
    BUBBLE_FOLLOW_LERP_SPEED: 0.1,
    MOUSE_IDLE_TIMEOUT: 150,
    SWIPE_CLOSE_THRESHOLD_Y: 75,
    MOBILE_BREAKPOINT: 768,
    AUDIO_FADE_IN_DURATION: 4140,
    INITIAL_VOLUME: 0.65, 
    FORM_FEEDBACK_DURATION: 5000,
    FORM_VALIDATION_DURATION: 2500,
    PLAYER_DEFAULT_WIDTH_REM: 28.125,
    LAYOUT_MARGIN_REM: 1.25,
    PLAYER_MIN_FUNCTIONAL_WIDTH_REM: 17.5,

    // Lock-screen / notification details shown while music plays
    ARTIST_NAME: 'Louis Papalouis',
    ALBUM_NAME: 'Selected Works',
    LOCK_SCREEN_ARTWORK: [
        { src: 'web-app-manifest-512x512.png', sizes: '512x512', type: 'image/png' },
        { src: 'apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
    ],

    // Cloudflare Turnstile spam check for the contact form.
    // Leave empty to keep the maths question. Paste your Turnstile SITE key here
    // (the public one, never the secret key) once the worker checks tokens.
    TURNSTILE_SITE_KEY: '0x4AAAAAAGuLEbb4qqS0QuGE',

    RING_DOT_RADIUS: 3,
    REVEAL_HINT_DELAY: 1600,
    REVEAL_HINT_MAX_DURATION: 9000,
};

// --- DATA ---
// Pictures are stored with the site (images/desktop, images/mobile)
const backgroundImages = {
    desktop: ['images/desktop/1.webp', 'images/desktop/2.webp', 'images/desktop/3.webp', 'images/desktop/4.webp', 'images/desktop/5.webp', 'images/desktop/6.webp'],
    mobile: ['images/mobile/1.webp', 'images/mobile/2.webp', 'images/mobile/3.webp', 'images/mobile/4.webp', 'images/mobile/5.webp', 'images/mobile/6.webp', 'images/mobile/7.webp', 'images/mobile/8.webp', 'images/mobile/9.webp', 'images/mobile/10.webp', 'images/mobile/11.webp', 'images/mobile/12.webp', 'images/mobile/13.webp', 'images/mobile/14.webp', 'images/mobile/15.webp', 'images/mobile/16.webp', 'images/mobile/17.webp', 'images/mobile/18.webp', 'images/mobile/19.webp', 'images/mobile/20.webp', 'images/mobile/21.webp', 'images/mobile/22.webp', 'images/mobile/23.webp', 'images/mobile/24.webp', 'images/mobile/25.webp', 'images/mobile/26.webp', 'images/mobile/27.webp', 'images/mobile/28.webp']
};
const allUniqueTracks = [
    { url: "https://princip.github.io/mp3/Website_Aionios_Trygos.mp3", title: "Aionios Trygos" },
    { url: "https://princip.github.io/mp3/Website_Delta.mp3", title: "Delta" }, 
    { url: "https://princip.github.io/mp3/Website_Oh_Tilda.mp3", title: "Oh Tilda" }, 
    { url: "https://princip.github.io/mp3/Website_R_Is_For_Rain.mp3", title: "R is for Rain" }, 
    { url: "https://princip.github.io/mp3/Website_Mikro_Enthymio.mp3", title: "Mikro Enthymio" }, 
    { url: "https://princip.github.io/mp3/Website_Solar_Eclipse_no8.mp3", title: "Solar Eclipse no.8" }
];

// --- STATE MANAGEMENT ---
const state = {
    slides: [],
    currentVisualSlideIndex: 0,
    currentGlobalTrackIndex: 0,
    experienceHasStarted: false,
    isGreyscale: false, 
    volumeFadeInterval: null,
    initialAutoplayTimeoutId: null,
    userHasSetVolume: false,
    animationFrameId: null,
    canvasData: new Map(),
    mouseX: window.innerWidth / 2,
    mouseY: window.innerHeight / 2,
    revealerX: window.innerWidth / 2,
    revealerY: window.innerHeight / 2,
    isMouseMoving: false,
    mouseMoveTimeout: null,
    touchStartY: 0,
    isPinching: false,
    initialPinchDistance: 0,
    pinchStartRadius: 0,
    currentRevealRadius: CONFIG.INITIAL_REVEAL_RADIUS,
    targetRevealRadius: CONFIG.INITIAL_REVEAL_RADIUS,
    ringRadius: CONFIG.INITIAL_REVEAL_RADIUS,
    isOverInteractive: false,
    activeSheet: null,
    sheetOpener: null,
    contactFormTimeoutId: null,
    nowPlayingTimeoutId: null,
    playerControlsWired: false,
    minControlsWidth: 0,
    sheetCssMaxWidth: 0,
    rootFontSize: 16,
};

let currentLayoutIsMobile = null;

// --- DOM ELEMENT REFERENCES ---
const DOM = {
    body: document.body,
    gallery: document.querySelector('.gallery'),
    prevButton: document.getElementById('prev'),
    nextButton: document.getElementById('next'),
    colorRevealer: document.getElementById('color-revealer'),
    playerElement: document.getElementById('player'),
    playerWrapper: document.querySelector('.plyr-positioner'),
    contactForm: document.getElementById('contact-form'),
    workTrackListElement: document.getElementById('work-track-list'),
    trackTitleElement: document.getElementById('track-title'),
    unmuteOverlay: document.getElementById('unmute-overlay'),
    resetBtn: document.getElementById('reset-btn'),
    slideCounter: document.getElementById('slide-counter'),
    nowPlaying: document.getElementById('now-playing'),
    nowPlayingTitle: document.getElementById('np-title'),
    nowPlayingBars: document.getElementById('np-bars'),
    revealHint: document.getElementById('reveal-hint'),
    revealHintText: document.getElementById('reveal-hint-text'),
    sideButtons: document.querySelector('.side-buttons'),
    sheetButtons: {
        about: document.getElementById('about-btn'),
        work: document.getElementById('work-btn'),
        contact: document.getElementById('contact-btn'),
    },
    sheets: {
        about: document.getElementById('about-sheet'),
        work: document.getElementById('work-sheet'),
        contact: document.getElementById('contact-sheet'),
    },
};

// --- UTILITY FUNCTIONS ---
const UTILS = {
    debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => { clearTimeout(timeout); func(...args); };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    },
    isMobileLayout: () => window.innerWidth <= CONFIG.MOBILE_BREAKPOINT,
    isTouchDevice: () => window.matchMedia('(pointer: coarse)').matches,
    isIOS: () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1),
    lerp: (start, end, amt) => (1 - amt) * start + amt * end,
};

// =======================================================================
// === FIRST-VISIT REVEAL HINT ===
// =======================================================================

const RevealHint = {
    storageKey: 'revealHintSeen',
    visible: false,
    travel: 0,
    lastX: null,
    lastY: null,
    hideTimeoutId: null,

    alreadySeen() {
        try { return localStorage.getItem(this.storageKey) === '1'; } catch (e) { return false; }
    },

    show() {
        if (!DOM.revealHint || state.activeSheet || this.alreadySeen()) return;
        DOM.revealHintText.textContent = UTILS.isTouchDevice() ? 'touch and drag to reveal colour' : 'move to reveal colour';
        this.visible = true;
        this.travel = 0;
        this.lastX = null;
        DOM.revealHint.classList.add('show');
        try { localStorage.setItem(this.storageKey, '1'); } catch (e) { /* private mode: show again next time */ }
        this.hideTimeoutId = setTimeout(() => this.hide(), CONFIG.REVEAL_HINT_MAX_DURATION);
    },

    hide() {
        if (!this.visible) return;
        this.visible = false;
        clearTimeout(this.hideTimeoutId);
        DOM.revealHint.classList.remove('show');
    },

    // Hide once the visitor has actually moved around a little
    trackMovement(x, y) {
        if (!this.visible) return;
        if (this.lastX !== null) this.travel += Math.hypot(x - this.lastX, y - this.lastY);
        this.lastX = x;
        this.lastY = y;
        if (this.travel > 140) this.hide();
    }
};

// =======================================================================
// === CLOUDFLARE TURNSTILE (spam check, used once a site key is set) ===
// =======================================================================

const Turnstile = {
    widgetId: null,

    enabled: () => Boolean(CONFIG.TURNSTILE_SITE_KEY),

    init() {
        if (!this.enabled() || !DOM.contactForm) return;
        DOM.contactForm.classList.add('uses-turnstile');
        window.onTurnstileLoad = () => {
            this.widgetId = window.turnstile.render('#turnstile-widget', {
                sitekey: CONFIG.TURNSTILE_SITE_KEY,
                theme: 'dark',
                size: 'flexible',
                appearance: 'interaction-only', // most visitors never see it
            });
        };
        const script = document.createElement('script');
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onTurnstileLoad';
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
    },

    token() {
        if (this.widgetId === null || !window.turnstile) return '';
        return window.turnstile.getResponse(this.widgetId) || '';
    },

    // Each token works once, so get a fresh one after every attempt
    reset() {
        if (this.widgetId !== null && window.turnstile) window.turnstile.reset(this.widgetId);
    }
};

// =======================================================================
// === LOCK-SCREEN / NOTIFICATION CONTROLS (Media Session) ===
// =======================================================================

const MediaSessionControls = {
    supported: () => 'mediaSession' in navigator,

    init() {
        if (!this.supported()) return;
        const setHandler = (action, handler) => {
            try { navigator.mediaSession.setActionHandler(action, handler); } catch (e) { /* action not supported here */ }
        };
        setHandler('play', () => state.player?.play());
        setHandler('pause', () => state.player?.pause());
        setHandler('previoustrack', handlePrevTrack);
        setHandler('nexttrack', handleNextTrack);
    },

    setTrack(track) {
        if (!this.supported() || typeof MediaMetadata === 'undefined') return;
        navigator.mediaSession.metadata = new MediaMetadata({
            title: track.title,
            artist: CONFIG.ARTIST_NAME,
            album: CONFIG.ALBUM_NAME,
            artwork: CONFIG.LOCK_SCREEN_ARTWORK.map(a => ({ ...a, src: new URL(a.src, document.baseURI).href })),
        });
    },

    setPlaying(isPlaying) {
        if (!this.supported()) return;
        navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
    }
};

// =======================================================================
// === NOW PLAYING LINE & PICTURE COUNTER ===
// =======================================================================

function setNowPlaying(title) {
    if (!DOM.nowPlayingTitle) return;
    if (!DOM.nowPlayingTitle.textContent) {
        DOM.nowPlayingTitle.textContent = title;
        return;
    }
    DOM.nowPlaying.classList.add('changing');
    clearTimeout(state.nowPlayingTimeoutId);
    state.nowPlayingTimeoutId = setTimeout(() => {
        DOM.nowPlayingTitle.textContent = title;
        DOM.nowPlaying.classList.remove('changing');
    }, 350);
}

function setNowPlayingBars(isPlaying) {
    DOM.nowPlayingBars?.classList.toggle('paused', !isPlaying);
    DOM.workTrackListElement?.classList.toggle('is-paused', !isPlaying);
}

function updateSlideCounter() {
    if (!DOM.slideCounter) return;
    const pad = (n) => String(n).padStart(2, '0');
    DOM.slideCounter.textContent = `${pad(state.currentVisualSlideIndex + 1)} / ${pad(state.slides.length)}`;
}

// =======================================================================
// === ADAPTIVE LAYOUT IMPLEMENTATION ===
// =======================================================================

function resetLayoutStyles() {
    if (state.activeSheet) {
        state.activeSheet.style.width = '';
    }
    DOM.playerWrapper.style.transform = '';
}

function updateAdaptiveLayout() {
    if (UTILS.isMobileLayout() || !state.activeSheet) {
        resetLayoutStyles();
        return;
    }
    
    const rootFontSize = state.rootFontSize;
    const viewportWidth = window.innerWidth;
    const sideMenuRect = DOM.sideButtons.getBoundingClientRect();
    
    const margin = CONFIG.LAYOUT_MARGIN_REM * rootFontSize;
    const playerDefaultWidthPx = CONFIG.PLAYER_DEFAULT_WIDTH_REM * rootFontSize;

    const spaceNeededLeft = sideMenuRect.right > 0 ? sideMenuRect.right + margin : (150 + margin);
    const spaceNeededRight = (playerDefaultWidthPx + margin);
    
    const calculatedWidth = viewportWidth - spaceNeededLeft - spaceNeededRight;
    const finalPanelWidth = Math.min(calculatedWidth, state.sheetCssMaxWidth);
    
    const panelHalfWidth = finalPanelWidth / 2;
    const viewportCenter = viewportWidth / 2;
    const panelRightEdge = viewportCenter + panelHalfWidth;
    const playerLeftEdge = viewportWidth - spaceNeededRight;
    
    let playerScale = 1.0;
    if (panelRightEdge > playerLeftEdge) {
        const availableSpaceForPlayer = viewportWidth - panelRightEdge - margin;
        playerScale = availableSpaceForPlayer / playerDefaultWidthPx;
    }
    
    const finalPanelWidthRem = finalPanelWidth / rootFontSize;
    state.activeSheet.style.width = `${Math.max(0, finalPanelWidthRem)}rem`;
    
    // Scale the player together with its "now playing" line
    const clampedScale = Math.min(1.0, Math.max(0.5, playerScale));
    DOM.playerWrapper.style.transform = `scale(${clampedScale})`;
}

function createGreyscaleImageData(sourceCtx, width, height) {
    const originalPixels = sourceCtx.getImageData(0, 0, width, height);
    const d = originalPixels.data;
    for (let i = 0; i < d.length; i += 4) {
        const r = d[i];
        const g = d[i + 1];
        const b = d[i + 2];
        const gray = 0.299 * r + 0.587 * g + 0.114 * b;
        d[i] = d[i + 1] = d[i + 2] = gray;
    }
    return originalPixels;
}

// --- CORE APPLICATION LOGIC ---

function resetColorReveal() {
    closeAllSheets();
    state.isGreyscale = true;
    const currentSlideElement = state.slides[state.currentVisualSlideIndex];
    const data = state.canvasData.get(currentSlideElement);
    if (!data?.canvas || !data.img) {
        console.warn("Reset called but no canvas data available. State set to greyscale.");
        return;
    }
    const { canvas, img } = data;
    gsap.to(canvas, {
        opacity: 0,
        duration: 0.4,
        ease: 'power1.out',
        onComplete: () => {
            sizeAndDrawInitial(currentSlideElement, img);
            gsap.to(canvas, { opacity: 1, duration: 0.4, ease: 'power1.in' });
        }
    });
    
    // Track reset action
    Analytics.track('color_reveal_reset');
}

function initAudioPlayer() {
    const player = new Plyr(DOM.playerElement, {
        controls: ['play', 'rewind', 'fast-forward', 'progress', 'mute', 'volume'],
        hideControls: false,
        i18n: { rewind: 'Previous Track', fastForward: 'Next Track' }
    });
    state.player = player;

    const cancelInitialAutoplay = () => {
        if (state.initialAutoplayTimeoutId) {
            clearTimeout(state.initialAutoplayTimeoutId);
            state.initialAutoplayTimeoutId = null;
        }
    };

    const interruptVolumeFade = () => {
        if (state.volumeFadeInterval) {
            clearInterval(state.volumeFadeInterval);
            state.volumeFadeInterval = null;
        }
    };

    player.on('ready', (event) => {
        const controlsElement = event.detail.plyr.elements.controls;
        if (!controlsElement) return;
        // "ready" can fire again when the track changes: wire the buttons only once,
        // otherwise one tap would skip several tracks
        if (state.playerControlsWired) return;
        state.playerControlsWired = true;
        const nonFlexibleControls = controlsElement.querySelectorAll('button, .plyr__volume');
        let totalWidth = 0;
        nonFlexibleControls.forEach(el => {
            totalWidth += el.offsetWidth;
        });
        const controlsBuffer = 20;
        state.minControlsWidth = totalWidth + controlsBuffer;
        controlsElement.querySelector('button[data-plyr="rewind"]')?.addEventListener('click', handlePrevTrack);
        controlsElement.querySelector('button[data-plyr="fast-forward"]')?.addEventListener('click', handleNextTrack);
        
        const volumeContainer = controlsElement.querySelector('.plyr__volume');
        if (volumeContainer) {
            volumeContainer.addEventListener('pointerdown', () => {
                interruptVolumeFade();
                state.userHasSetVolume = true;
            });
        }
    });

    player.on('play', () => {
        if (state.initialAutoplayTimeoutId) {
            cancelInitialAutoplay();
            interruptVolumeFade();
            state.player.volume = 0;
            fadeVolumeIn(CONFIG.INITIAL_VOLUME, CONFIG.AUDIO_FADE_IN_DURATION);
        }
        
        // Track play event
        const currentTrack = allUniqueTracks[state.currentGlobalTrackIndex];
        Analytics.trackPlay(currentTrack.title, state.currentGlobalTrackIndex);
    });

    player.on('playing', () => {
        setNowPlayingBars(true);
        MediaSessionControls.setPlaying(true);
    });

    player.on('pause', () => {
        cancelInitialAutoplay();
        interruptVolumeFade();
        setNowPlayingBars(false);
        MediaSessionControls.setPlaying(false);
    });

    // Track audio progress: one event each at 25%, 50% and 75%
    player.on('timeupdate', () => {
        if (!player.duration || player.duration === 0) return;
        const currentTrack = allUniqueTracks[state.currentGlobalTrackIndex];
        const percentageListened = (player.currentTime / player.duration) * 100;
        Analytics.checkProgress(currentTrack.title, percentageListened, player.duration, player.currentTime);
    });

    player.on('ended', () => {
        // Track completion before moving to next track
        const currentTrack = allUniqueTracks[state.currentGlobalTrackIndex];
        Analytics.trackCompletion(currentTrack.title, 100);
        
        handleNextTrack();
    });
}

function fadeVolumeIn(targetVolume, duration) {
    if (state.volumeFadeInterval) clearInterval(state.volumeFadeInterval);
    const steps = 50;
    const intervalTime = duration / steps;
    const volumeIncrement = targetVolume / steps;
    state.volumeFadeInterval = setInterval(() => {
        const newVolume = state.player.volume + volumeIncrement;
        if (newVolume < targetVolume) {
            state.player.volume = newVolume;
        } else {
            state.player.volume = targetVolume;
            clearInterval(state.volumeFadeInterval);
            state.volumeFadeInterval = null;
        }
    }, intervalTime);
}

function loadGlobalTrack(globalTrackIdx, playImmediately = true) {
    // Track completion of previous track if it was playing
    if (state.player && state.currentGlobalTrackIndex !== globalTrackIdx && Analytics.currentTrack) {
        const previousTrack = allUniqueTracks[state.currentGlobalTrackIndex];
        if (previousTrack && state.player.duration > 0) {
            const percentageListened = (state.player.currentTime / state.player.duration) * 100;
            Analytics.trackCompletion(previousTrack.title, percentageListened);
        }
    }
    
    if (playImmediately && state.experienceHasStarted) {
        if (state.volumeFadeInterval) {
            clearInterval(state.volumeFadeInterval);
            state.volumeFadeInterval = null;
        }
        // Keep the listener's volume instead of jumping to full.
        // If the opening fade-in was cut short, settle at the usual level.
        if (!state.userHasSetVolume && state.player.volume < CONFIG.INITIAL_VOLUME) {
            state.player.volume = CONFIG.INITIAL_VOLUME;
        }
    }
    state.currentGlobalTrackIndex = globalTrackIdx;
    const track = allUniqueTracks[state.currentGlobalTrackIndex];
    if (!track) {
        console.error(`Global track not found for index ${globalTrackIdx}`);
        DOM.trackTitleElement.textContent = "Error: Track not found";
        return;
    }
    const keptVolume = state.player.volume;
    const keptMuted = state.player.muted;
    state.player.source = { type: 'audio', sources: [{ src: track.url, type: 'audio/mp3' }] };
    state.player.volume = keptVolume;
    state.player.muted = keptMuted;
    DOM.trackTitleElement.textContent = track.title;
    setNowPlaying(track.title);
    MediaSessionControls.setTrack(track);
    updateWorkSheetHighlight(state.currentGlobalTrackIndex);
    if (playImmediately) {
        state.player.play().catch(e => console.warn("Autoplay failed:", e));
    }
}

function handleNextTrack() { 
    let nextTrackIndex = (state.currentGlobalTrackIndex + 1) % allUniqueTracks.length; 
    loadGlobalTrack(nextTrackIndex, true); 
}

function handlePrevTrack() { 
    let prevTrackIndex = (state.currentGlobalTrackIndex - 1 + allUniqueTracks.length) % allUniqueTracks.length; 
    loadGlobalTrack(prevTrackIndex, true); 
}

function initGallery() {
    DOM.gallery.innerHTML = '';
    const imagesToUse = UTILS.isMobileLayout() ? backgroundImages.mobile : backgroundImages.desktop;
    imagesToUse.forEach((_, i) => {
        const slide = document.createElement('div');
        slide.className = 'slide';
        slide.id = `slide${i + 1}`;
        const canvas = document.createElement('canvas');
        canvas.className = 'background-canvas';
        slide.appendChild(canvas);
        DOM.gallery.appendChild(slide);
    });
    state.slides = document.querySelectorAll('.slide');
}

function getImageUrlForSlide(index) { 
    const imageSet = UTILS.isMobileLayout() ? backgroundImages.mobile : backgroundImages.desktop; 
    return imageSet[index % imageSet.length]; 
}

// Browsers that can turn a picture grey on the graphics chip (fast); others use the pixel loop
const SUPPORTS_CANVAS_FILTER = typeof CanvasRenderingContext2D !== 'undefined'
    && 'filter' in CanvasRenderingContext2D.prototype;

function initSlideCanvas(slideElement, index, forceReload = false) {
    const canvas = slideElement.querySelector('.background-canvas');
    if (!canvas) return;
    if (forceReload && state.canvasData.has(slideElement)) { state.canvasData.delete(slideElement); }
    if (state.canvasData.has(slideElement)) return;
    const ctx = canvas.getContext('2d');
    const colorCanvas = document.createElement('canvas');
    // Only the slow fallback reads pixels back, so only it needs this hint
    const colorCtx = colorCanvas.getContext('2d', { willReadFrequently: !SUPPORTS_CANVAS_FILTER });
    const img = new Image();
    img.crossOrigin = "Anonymous";
    const slideDataEntry = { canvas, ctx, colorCanvas, colorCtx, img: null };
    state.canvasData.set(slideElement, slideDataEntry);
    img.onload = () => {
        slideDataEntry.img = img;
        sizeAndDrawInitial(slideElement, img);
        if (index === state.currentVisualSlideIndex && state.experienceHasStarted) { startRevealAnimation(); }
    };
    img.onerror = (err) => { console.error(`Failed to load image for slide ${index}:`, getImageUrlForSlide(index), err); sizeAndDrawInitial(slideElement, null); };
    img.src = getImageUrlForSlide(index);
}

function sizeAndDrawInitial(slideElement, img) {
    const data = state.canvasData.get(slideElement);
    if (!data?.canvas || !data.ctx) return;
    const { canvas, ctx, colorCanvas, colorCtx } = data;
    const dpr = window.devicePixelRatio || 1;
    const { offsetWidth: containerWidth, offsetHeight: containerHeight } = slideElement;
    const physicalWidth = Math.round(containerWidth * dpr);
    const physicalHeight = Math.round(containerHeight * dpr);
    if (canvas.width !== physicalWidth || canvas.height !== physicalHeight) {
        canvas.width = physicalWidth; canvas.height = physicalHeight;
        colorCanvas.width = physicalWidth; colorCanvas.height = physicalHeight;
    }
    canvas.style.width = `${containerWidth}px`; canvas.style.height = `${containerHeight}px`;
    ctx.clearRect(0, 0, canvas.width, canvas.height); colorCtx.clearRect(0, 0, colorCanvas.width, colorCanvas.height);
    if (!img || !img.complete || img.naturalWidth === 0) { ctx.fillStyle = '#1a1a1a'; ctx.fillRect(0, 0, canvas.width, canvas.height); return; }
    const imgAspect = img.naturalWidth / img.naturalHeight;
    const canvasAspect = canvas.width / canvas.height;
    let drawWidth, drawHeight, drawX, drawY;
    if (imgAspect > canvasAspect) { drawHeight = canvas.height; drawWidth = drawHeight * imgAspect; drawX = (canvas.width - drawWidth) / 2; drawY = 0; }
    else { drawWidth = canvas.width; drawHeight = drawWidth / imgAspect; drawX = 0; drawY = (canvas.height - drawHeight) / 2; }
    colorCtx.drawImage(img, drawX, drawY, drawWidth, drawHeight);
    if (SUPPORTS_CANVAS_FILTER) {
        ctx.filter = 'grayscale(1)';
        ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight);
        ctx.filter = 'none';
    } else {
        const greyImageData = createGreyscaleImageData(colorCtx, canvas.width, canvas.height);
        ctx.putImageData(greyImageData, 0, 0);
    }
}

// Soft-edged brush: colour fades in towards the edge of the circle
const brush = { canvas: document.createElement('canvas'), size: 0 };
brush.ctx = brush.canvas.getContext('2d');

function paintColour(ctx, colorCanvas, x, y, radius) {
    const size = Math.max(2, Math.ceil(radius * 2));
    if (brush.size !== size) {
        brush.canvas.width = brush.canvas.height = size;
        brush.size = size;
    }
    const b = brush.ctx;
    const left = x - size / 2;
    const top = y - size / 2;
    b.globalCompositeOperation = 'source-over';
    b.clearRect(0, 0, size, size);
    b.drawImage(colorCanvas, left, top, size, size, 0, 0, size, size);
    b.globalCompositeOperation = 'destination-in';
    const fade = b.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    fade.addColorStop(0, 'rgba(0, 0, 0, 1)');
    fade.addColorStop(0.55, 'rgba(0, 0, 0, 1)');
    fade.addColorStop(1, 'rgba(0, 0, 0, 0)');
    b.fillStyle = fade;
    b.fillRect(0, 0, size, size);
    ctx.drawImage(brush.canvas, left, top);
}

function revealLoop() {
    state.animationFrameId = null;
    const data = state.canvasData.get(state.slides[state.currentVisualSlideIndex]);
    const ringTarget = state.isOverInteractive ? CONFIG.RING_DOT_RADIUS : state.currentRevealRadius;
    const isBubbleStatic = Math.abs(state.targetRevealRadius - state.currentRevealRadius) < 0.1;
    const isRingStatic = Math.abs(ringTarget - state.ringRadius) < 0.1;
    const isFollowing = Math.abs(state.mouseX - state.revealerX) > 0.5 || Math.abs(state.mouseY - state.revealerY) > 0.5;
    // Nothing moving: stop asking for frames (saves battery). Movement wakes the loop again.
    if (state.isGreyscale || (!state.isMouseMoving && !state.isPinching && !isFollowing && isBubbleStatic && isRingStatic)) {
        return;
    }
    state.revealerX = UTILS.lerp(state.revealerX, state.mouseX, CONFIG.BUBBLE_FOLLOW_LERP_SPEED);
    state.revealerY = UTILS.lerp(state.revealerY, state.mouseY, CONFIG.BUBBLE_FOLLOW_LERP_SPEED);
    state.currentRevealRadius = UTILS.lerp(state.currentRevealRadius, state.targetRevealRadius, CONFIG.BUBBLE_SIZE_LERP_SPEED);
    state.ringRadius = UTILS.lerp(state.ringRadius, ringTarget, 0.2);
    updateBubbleSize();
    DOM.colorRevealer.style.transform = `translate(${state.revealerX}px, ${state.revealerY}px) translate(-50%, -50%)`;
    // Over buttons and panels the ring shrinks to a dot and doesn't paint
    if (data?.ctx && data.colorCanvas && data.img && !state.isOverInteractive) {
        const dpr = window.devicePixelRatio || 1;
        try {
            paintColour(data.ctx, data.colorCanvas, state.revealerX * dpr, state.revealerY * dpr, state.currentRevealRadius * dpr);
        } catch (e) {
            console.error("Error drawing image in revealLoop:", e);
        }
    }
    state.animationFrameId = requestAnimationFrame(revealLoop);
}

function startRevealAnimation() { 
    if (state.animationFrameId) cancelAnimationFrame(state.animationFrameId); 
    state.animationFrameId = null;
    if (state.canvasData.has(state.slides[state.currentVisualSlideIndex])) { 
        state.animationFrameId = requestAnimationFrame(revealLoop); 
    } 
}

// Restart the loop after it went to sleep
function wakeRevealAnimation() {
    if (!state.experienceHasStarted || state.animationFrameId) return;
    startRevealAnimation();
}

function stopRevealAnimation() { 
    if (state.animationFrameId) { 
        cancelAnimationFrame(state.animationFrameId); 
        state.animationFrameId = null; 
    } 
}

function showSlide(targetIndex) {
    if (targetIndex === state.currentVisualSlideIndex && state.slides[targetIndex].classList.contains('current-slide')) return;
    stopRevealAnimation();
    state.currentVisualSlideIndex = targetIndex;
    state.slides.forEach((slide, i) => { 
        slide.classList.toggle('current-slide', i === state.currentVisualSlideIndex); 
        if (i === state.currentVisualSlideIndex) { 
            initSlideCanvas(slide, i, false); 
        } 
    });
    if (state.experienceHasStarted) startRevealAnimation();
    updateSlideCounter();
    preloadNeighborSlides(state.currentVisualSlideIndex);
}

function preloadNeighborSlides(currentIndex) { 
    const offsets = [-2, -1, 1, 2]; 
    const totalSlides = state.slides.length; 
    offsets.forEach(offset => { 
        const targetIndex = (currentIndex + offset + totalSlides) % totalSlides; 
        const slideElement = state.slides[targetIndex]; 
        if (slideElement && !state.canvasData.has(slideElement)) { 
            initSlideCanvas(slideElement, targetIndex, false); 
        } 
    }); 
}

function handleNavButtonClick(direction) { 
    const newIndex = (state.currentVisualSlideIndex + direction + state.slides.length) % state.slides.length; 
    showSlide(newIndex); 
}

function toggleSheet(sheetName) {
    const sheetElement = DOM.sheets[sheetName];
    const isVisible = sheetElement.classList.contains('visible');
    closeAllSheets(); 
    if (!isVisible) {
        sheetElement.classList.add('visible');
        DOM.body.classList.add('sheet-is-open'); 
        state.activeSheet = sheetElement;
        state.sheetOpener = DOM.sheetButtons[sheetName] || null;
        DOM.sheetButtons[sheetName]?.setAttribute('aria-expanded', 'true');
        RevealHint.hide();
        updateAdaptiveLayout();
        sheetElement.querySelector('h2, li[tabindex="0"], input, textarea, button, .sheet-close')?.focus();
        
        // Track section engagement
        Analytics.track('section_opened', { section: sheetName });
    }
}

function closeAllSheets({ returnFocus = false } = {}) {
    if (state.activeSheet === DOM.sheets.contact) {
        resetContactForm();
    }
    const opener = state.sheetOpener;
    state.sheetOpener = null;
    Object.values(DOM.sheets).forEach(s => s.classList.remove('visible'));
    Object.values(DOM.sheetButtons).forEach(b => b?.setAttribute('aria-expanded', 'false'));
    DOM.body.classList.remove('sheet-is-open');
    state.activeSheet = null;
    updateAdaptiveLayout();
    if (returnFocus) opener?.focus();
}

// Keep keyboard focus inside the open panel (Tab / Shift+Tab wrap around)
function trapFocusInSheet(event) {
    if (event.key !== 'Tab' || !state.activeSheet) return;
    const focusable = [...state.activeSheet.querySelectorAll('button, input, textarea, [tabindex="0"], iframe')]
        .filter(el => !el.disabled && el.offsetParent !== null && !el.classList.contains('honeypot'));
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const inside = state.activeSheet.contains(document.activeElement);
    if (event.shiftKey && (document.activeElement === first || !inside)) {
        event.preventDefault();
        last.focus();
    } else if (!event.shiftKey && (document.activeElement === last || !inside)) {
        event.preventDefault();
        first.focus();
    }
}

function setContactFormState(formState) {
    const submitButton = DOM.contactForm.querySelector('button[type="submit"]'); 
    const feedbackEl = DOM.contactForm.querySelector('.form-feedback');
    submitButton.disabled = false; 
    submitButton.classList.remove('feedback-active'); 
    feedbackEl.classList.remove('visible', 'success', 'error');
    if (state.contactFormTimeoutId) { clearTimeout(state.contactFormTimeoutId); }
    switch (formState) {
        case 'sending': 
            submitButton.disabled = true; 
            submitButton.textContent = 'sending...'; 
            break;
        case 'success': 
            submitButton.disabled = true; 
            submitButton.classList.add('feedback-active'); 
            submitButton.textContent = 'thank you! your message has been sent.'; 
            state.contactFormTimeoutId = setTimeout(() => setContactFormState('idle'), CONFIG.FORM_FEEDBACK_DURATION); 
            break;
        case 'validationError': 
            submitButton.disabled = true; 
            submitButton.classList.add('feedback-active'); 
            submitButton.textContent = "oops! looks like some info's missing."; 
            state.contactFormTimeoutId = setTimeout(() => setContactFormState('idle'), CONFIG.FORM_VALIDATION_DURATION); 
            break;
        case 'captchaError':
            submitButton.disabled = true;
            submitButton.classList.add('feedback-active');
            submitButton.textContent = "incorrect answer. please try again.";
            state.contactFormTimeoutId = setTimeout(() => setContactFormState('idle'), CONFIG.FORM_VALIDATION_DURATION);
            break;
        case 'turnstileError':
            submitButton.disabled = true;
            submitButton.classList.add('feedback-active');
            submitButton.textContent = "spam check not finished. please try again in a moment.";
            state.contactFormTimeoutId = setTimeout(() => setContactFormState('idle'), CONFIG.FORM_VALIDATION_DURATION);
            break;
        case 'serverError': 
            feedbackEl.textContent = 'Sorry, an error occurred. Please try again.'; 
            feedbackEl.classList.add('error', 'visible'); 
            setContactFormState('idle'); 
            break;
        case 'idle': 
        default: 
            submitButton.disabled = false; 
            submitButton.textContent = 'send'; 
            break;
    }
}

function resetContactForm() { 
    if (!DOM.contactForm) return; 
    DOM.contactForm.reset(); 
    setContactFormState('idle');
    Captcha.reset();
}

function handleContactFormSubmit(e) {
    e.preventDefault();
    
    // Honeypot check (if filled, it's a bot)
    const honeypot = document.getElementById('website');
    if (honeypot && honeypot.value !== '') {
        console.warn('Bot detected via honeypot');
        Analytics.track('form_spam_blocked', { method: 'honeypot' });
        return; // Silently fail for bots
    }
    
    // Spam check: Cloudflare Turnstile once its site key is set, otherwise the maths question
    let turnstileToken = '';
    if (Turnstile.enabled()) {
        turnstileToken = Turnstile.token();
        if (!turnstileToken) {
            setContactFormState('turnstileError');
            Analytics.track('form_captcha_failed', { method: 'turnstile' });
            return;
        }
    } else {
        const captchaInput = document.getElementById('captcha');
        if (!Captcha.validate(captchaInput.value)) {
            setContactFormState('captchaError');
            Captcha.reset();
            Analytics.track('form_captcha_failed');
            return;
        }
    }

    setContactFormState('sending');
    const fd = new FormData(DOM.contactForm);

    // Remove honeypot and captcha from submission
    fd.delete('website');
    fd.delete('captcha');
    fd.delete('cf-turnstile-response'); // sent below under a clearer name
    const payload = Object.fromEntries(fd);
    if (turnstileToken) payload.turnstileToken = turnstileToken;

    const workerUrl = 'https://contact-form-handler.louiloui.workers.dev';
    fetch(workerUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    })
    .then(response => { 
        if (!response.ok) { 
            return response.json().then(err => { 
                throw new Error(err.error || `Server error: ${response.status}`) 
            }); 
        } 
        return response.json(); 
    })
    .then(data => { 
        if (data.success) {
            DOM.contactForm.reset();
            setContactFormState('success');
            Captcha.reset();
            Turnstile.reset();
            
            // Track successful form submission
            Analytics.track('form_submitted', { success: true });
        } else { 
            throw new Error(data.error || 'An unknown logical error occurred.'); 
        } 
    })
    .catch(error => { 
        console.error('Form Submission Error:', error);
        Turnstile.reset();
        const message = (error.message || '').toLowerCase();
        if (message.includes('missing required fields')) {
            setContactFormState('validationError');
        } else if (message.includes('verification') || message.includes('turnstile')) {
            setContactFormState('turnstileError');
        } else {
            setContactFormState('serverError');
        }
        
        // Track failed submission
        Analytics.track('form_submitted', { success: false, error: error.message });
    });
}

function formatDuration(seconds) {
    if (!Number.isFinite(seconds) || seconds <= 0) return '';
    const total = Math.round(seconds);
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

// Read each track's length from the start of its file (no full download)
function loadTrackDurations() {
    allUniqueTracks.forEach((track, idx) => {
        const probe = new Audio();
        probe.preload = 'metadata';
        probe.addEventListener('loadedmetadata', () => {
            const cell = DOM.workTrackListElement.querySelector(`li[data-global-track-index="${idx}"] .track-length`);
            if (cell) cell.textContent = formatDuration(probe.duration);
            probe.removeAttribute('src');
            probe.load();
        }, { once: true });
        probe.src = track.url;
    });
}

function populateWorkSheet() { 
    DOM.workTrackListElement.innerHTML = ''; 
    allUniqueTracks.forEach((track, globalIdx) => { 
        const li = document.createElement('li'); 
        li.innerHTML = `
            <span class="track-number">${String(globalIdx + 1).padStart(2, '0')}</span>
            <span class="track-name"></span>
            <span class="track-bars np-bars" aria-hidden="true"><i></i><i></i><i></i></span>
            <span class="track-length"></span>`;
        li.querySelector('.track-name').textContent = track.title;
        li.dataset.globalTrackIndex = globalIdx; 
        li.setAttribute('role', 'button'); 
        li.setAttribute('tabindex', '0'); 
        li.addEventListener('click', () => loadGlobalTrack(globalIdx, true)); 
        li.addEventListener('keydown', (event) => { 
            if (event.key === 'Enter' || event.key === ' ') { 
                event.preventDefault(); 
                loadGlobalTrack(globalIdx, true); 
            } 
        }); 
        DOM.workTrackListElement.appendChild(li); 
    }); 
}

function updateWorkSheetHighlight(playingGlobalTrackIdx) { 
    const allTrackItems = DOM.workTrackListElement.querySelectorAll('li'); 
    allTrackItems.forEach(item => { 
        const isCurrent = parseInt(item.dataset.globalTrackIndex) === playingGlobalTrackIdx; 
        item.classList.toggle('current-track-item', isCurrent); 
        item.setAttribute('aria-current', isCurrent ? 'true' : 'false'); 
        if (isCurrent && DOM.sheets.work.classList.contains('visible')) { 
            item.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); 
        } 
    }); 
}

function updateRevealerPosition(event) {
    if (state.isGreyscale) {
        state.isGreyscale = false;
        sizeAndDrawInitial(state.slides[state.currentVisualSlideIndex], state.canvasData.get(state.slides[state.currentVisualSlideIndex])?.img);
    }
    let pageX, pageY, target;
    if (event.touches?.length > 0) { 
        pageX = event.touches[0].pageX; 
        pageY = event.touches[0].pageY; 
        target = document.elementFromPoint(pageX, pageY); 
    } else { 
        pageX = event.pageX; 
        pageY = event.pageY; 
        target = event.target; 
    }
    
    if (UTILS.isMobileLayout() && target?.closest('.side-buttons')) {
        DOM.colorRevealer.style.opacity = '0';
        return; 
    }

    state.mouseX = pageX;
    state.mouseY = pageY;
    state.isMouseMoving = true;
    RevealHint.trackMovement(pageX, pageY);
    
    clearTimeout(state.mouseMoveTimeout); 
    state.mouseMoveTimeout = setTimeout(() => { 
        state.isMouseMoving = false;
    }, CONFIG.MOUSE_IDLE_TIMEOUT);
    
    const interactiveSelector = '.menu-button, .picture-controls, .plyr-positioner, .bottom-sheet, input, textarea, button, #work-track-list li, #unmute-overlay';
    // Over buttons and panels the ring shrinks to a small dot instead of disappearing
    state.isOverInteractive = Boolean(target?.closest(interactiveSelector));
    DOM.colorRevealer.style.opacity = state.isOverInteractive ? '0.6' : '1';
    wakeRevealAnimation();
}

function updateBubbleSize() { 
    if (!DOM.colorRevealer) return; 
    const diameter = state.ringRadius * 2; 
    DOM.colorRevealer.style.width = `${diameter}px`; 
    DOM.colorRevealer.style.height = `${diameter}px`; 
}

function resizeAllCanvases() {
    for (const [slideElement, data] of state.canvasData.entries()) {
        if (data && data.img && data.img.complete) {
            sizeAndDrawInitial(slideElement, data.img);
        }
    }
}

function handleResize() {
    stopRevealAnimation();
    state.rootFontSize = parseFloat(getComputedStyle(document.documentElement).fontSize);
    const newLayoutIsMobile = UTILS.isMobileLayout();
    if (newLayoutIsMobile !== currentLayoutIsMobile) {
        console.log('Major layout change detected. Reloading assets.');
        currentLayoutIsMobile = newLayoutIsMobile;
        state.canvasData.clear();
        initGallery();
        showSlide(state.currentVisualSlideIndex);
    } else {
        resizeAllCanvases();
    }
    updateAdaptiveLayout();
    setTimeout(() => {
        if (state.experienceHasStarted) {
            startRevealAnimation();
        }
    }, 100);
}

function handleBubbleResize(event) {
    if (!state.experienceHasStarted || UTILS.isTouchDevice()) return; 
    if (event.target.closest('.sheet-content')) return;
    event.preventDefault(); 
    const delta = event.deltaY * CONFIG.BUBBLE_RESIZE_SENSITIVITY;
    const maxRadius = CONFIG.INITIAL_REVEAL_RADIUS * CONFIG.MAX_REVEAL_RADIUS_MULTIPLIER;
    const minRadius = CONFIG.INITIAL_REVEAL_RADIUS * CONFIG.MIN_REVEAL_RADIUS_MULTIPLIER;
    state.targetRevealRadius = Math.max(minRadius, Math.min(maxRadius, state.targetRevealRadius - delta));
    wakeRevealAnimation();
}

function handleTouchStart(event) {
    if (event.touches.length === 2) {
        event.preventDefault(); 
        state.isPinching = true; 
        const [t1, t2] = event.touches;
        state.initialPinchDistance = Math.hypot(t1.pageX - t2.pageX, t1.pageY - t2.pageY);
        state.pinchStartRadius = state.currentRevealRadius;
    } else { 
        updateRevealerPosition(event); 
    }
}

function handleTouchMove(event) {
    if (state.isGreyscale) {
        state.isGreyscale = false;
        sizeAndDrawInitial(state.slides[state.currentVisualSlideIndex], state.canvasData.get(state.slides[state.currentVisualSlideIndex])?.img);
    }
    if (state.isPinching && event.touches.length === 2) {
        event.preventDefault(); 
        const [t1, t2] = event.touches; 
        const currentPinchDistance = Math.hypot(t1.pageX - t2.pageX, t1.pageY - t2.pageY);
        const scaleFactor = currentPinchDistance / state.initialPinchDistance;
        const maxRadius = CONFIG.INITIAL_REVEAL_RADIUS * CONFIG.MAX_REVEAL_RADIUS_MULTIPLIER;
        const minRadius = CONFIG.INITIAL_REVEAL_RADIUS * CONFIG.MIN_REVEAL_RADIUS_MULTIPLIER;
        let newRadius = state.pinchStartRadius * scaleFactor;
        state.currentRevealRadius = Math.max(minRadius, Math.min(maxRadius, newRadius)); 
        state.targetRevealRadius = state.currentRevealRadius;
        state.ringRadius = state.currentRevealRadius;
        updateBubbleSize();
        wakeRevealAnimation();
    } else if (!state.isPinching) { 
        updateRevealerPosition(event); 
    }
}

function handleTouchEnd(event) { 
    if (state.isPinching && event.touches.length < 2) { 
        state.isPinching = false; 
        state.initialPinchDistance = 0; 
    } 
}

function handleSheetTouchStart(event) { 
    if (!UTILS.isTouchDevice() || !state.activeSheet) return; 
    state.touchStartY = event.touches[0].clientY; 
}

function handleSheetTouchEnd(event) {
    if (!UTILS.isTouchDevice() || !state.activeSheet || state.touchStartY === 0) return;
    const deltaY = event.changedTouches[0].clientY - state.touchStartY;
    if (deltaY > CONFIG.SWIPE_CLOSE_THRESHOLD_Y) { closeAllSheets(); } 
    state.touchStartY = 0;
}

function initEventListeners() {
    DOM.prevButton.addEventListener('click', () => handleNavButtonClick(-1));
    DOM.nextButton.addEventListener('click', () => handleNavButtonClick(1));
    Object.entries(DOM.sheetButtons).forEach(([name, button]) => { 
        button.addEventListener('click', () => toggleSheet(name)); 
    });
    document.querySelectorAll('.sheet-close').forEach(btn => btn.addEventListener('click', () => closeAllSheets({ returnFocus: true })));
    document.addEventListener('keydown', (e) => { 
        if (e.key === 'Escape' && state.activeSheet) closeAllSheets({ returnFocus: true }); 
        trapFocusInSheet(e);
    });
    DOM.contactForm.addEventListener('submit', handleContactFormSubmit);
    document.addEventListener('mousemove', updateRevealerPosition);
    document.addEventListener('touchstart', handleTouchStart, { passive: false });
    document.addEventListener('touchmove', handleTouchMove, { passive: false });
    document.addEventListener('touchend', handleTouchEnd);
    window.addEventListener('resize', UTILS.debounce(handleResize, 250));
    document.addEventListener('wheel', handleBubbleResize, { passive: false });
    DOM.resetBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        resetColorReveal();
    });
    Object.values(DOM.sheets).forEach(sheet => {
        sheet.addEventListener('touchstart', handleSheetTouchStart, { passive: true });
        sheet.addEventListener('touchend', handleSheetTouchEnd);
    });
    let lastTap = 0;
    document.addEventListener('touchend', (event) => {
        if (!UTILS.isTouchDevice() || !state.experienceHasStarted) return;
        const currentTime = new Date().getTime();
        const tapLength = currentTime - lastTap;
        if (tapLength < 300 && tapLength > 0) {
            event.preventDefault();
        }
        lastTap = currentTime;
    });
}

function initKeyboardHandlers() {
    if (!UTILS.isTouchDevice() || !DOM.contactForm) return;
    const inputs = DOM.contactForm.querySelectorAll('input, textarea');
    inputs.forEach(input => {
        input.addEventListener('focus', (e) => {
            DOM.body.classList.add('keyboard-active');
            setTimeout(() => { e.target.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 300);
        });
        input.addEventListener('blur', () => { DOM.body.classList.remove('keyboard-active'); });
    });
}

function main() {
    // Initialize analytics
    Analytics.init();
    
    // Initialize captcha
    Captcha.generate();
    
    currentLayoutIsMobile = UTILS.isMobileLayout();
    state.rootFontSize = parseFloat(getComputedStyle(document.documentElement).fontSize);
    state.sheetCssMaxWidth = 50 * state.rootFontSize;
    
    initGallery();
    initAudioPlayer();
    initEventListeners();
    updateBubbleSize();
    populateWorkSheet();
    loadTrackDurations();
    MediaSessionControls.init();
    loadGlobalTrack(state.currentGlobalTrackIndex, false);
    initKeyboardHandlers();
    Turnstile.init();
    showSlide(state.currentVisualSlideIndex);

    const startExperience = () => {
        if (state.experienceHasStarted) return;
        state.experienceHasStarted = true;
        state.userHasSetVolume = false;
        state.initialAutoplayTimeoutId = null;
        
        DOM.unmuteOverlay.classList.add('hidden');
        DOM.body.classList.add('experience-started');
        startRevealAnimation();
        
        // Track experience start
        Analytics.track('experience_started');

        setTimeout(() => RevealHint.show(), CONFIG.REVEAL_HINT_DELAY);

        const audioStartDelay = currentLayoutIsMobile ? 6200 : 5200;

        state.initialAutoplayTimeoutId = setTimeout(() => {
            state.initialAutoplayTimeoutId = null;

            if (state.player && !state.player.playing) {
                if (!state.userHasSetVolume) {
                    state.player.volume = 0;
                }

                const playPromise = state.player.play();

                if (!state.userHasSetVolume) {
                    fadeVolumeIn(CONFIG.INITIAL_VOLUME, CONFIG.AUDIO_FADE_IN_DURATION);
                }
                
                if (playPromise !== undefined) {
                    playPromise.catch(e => console.error("Delayed auto-play failed:", e));
                }
            }
        }, audioStartDelay);
    };

    const handleUserInteraction = () => {
        if (state.player?.media?.tagName === 'AUDIO') {
            const context = new(window.AudioContext || window.webkitAudioContext)();
            if (context.state === 'suspended') {
                context.resume();
            }
        }
        if (UTILS.isMobileLayout()) {
            const el = document.documentElement;
            const requestFullscreen = el.requestFullscreen || el.webkitRequestFullscreen || el.mozRequestFullScreen || el.msRequestFullscreen;
            if (requestFullscreen) {
                requestFullscreen.call(el)
                    .then(startExperience)
                    .catch(err => {
                        console.warn(`Fullscreen request failed: ${err.message}. Starting without it.`);
                        startExperience();
                    });
            } else {
                startExperience();
            }
        } else {
            startExperience();
        }
    };
    let interactionHandled = false;
    const onceHandler = (event) => {
        if (interactionHandled) return;
        interactionHandled = true;
        event.preventDefault();
        handleUserInteraction();
    };
    DOM.unmuteOverlay.addEventListener('touchend', onceHandler, { passive: false });
    DOM.unmuteOverlay.addEventListener('click', onceHandler);
    DOM.unmuteOverlay.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') onceHandler(event);
    });
    DOM.unmuteOverlay.focus({ preventScroll: true });
}

document.addEventListener('DOMContentLoaded', main);

// Expose analytics for debugging (window.Analytics.sessionId in the browser console)
window.Analytics = Analytics;
