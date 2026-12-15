<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';

const props = defineProps({
    title: { type: String, default: '' },
    user: { type: Object, default: null },
    dark: Boolean,
    busy: Boolean,
    restoring: Boolean,
});

const emit = defineEmits(['toggle-theme', 'sign-in', 'sign-out']);
const profile = ref(null);
const trigger = ref(null);

const initials = computed(() => {
    const parts = (props.user?.name ?? '').trim().split(/\s+/).filter(Boolean);
    return parts.slice(0, 2).map(part => Array.from(part)[0]).join('').toLocaleUpperCase() || 'U';
});

const themeLabel = computed(() => props.dark ? 'Switch to light mode' : 'Switch to dark mode');

function closeProfile(focusTrigger = false) {
    if (!profile.value?.open) return;
    profile.value.open = false;
    if (focusTrigger) trigger.value?.focus();
}

function closeOnOutsideClick(event) {
    if (profile.value && !profile.value.contains(event.target)) closeProfile();
}

function signOut() {
    closeProfile(true);
    emit('sign-out');
}

watch(() => props.title, () => closeProfile());
onMounted(() => document.addEventListener('click', closeOnOutsideClick));
onUnmounted(() => document.removeEventListener('click', closeOnOutsideClick));
</script>

<template>
    <header class="dashboard-top customer-topbar">
        <strong>{{ title }}</strong>

        <div class="topbar-controls">
            <button
                class="theme-toggle"
                type="button"
                :aria-label="themeLabel"
                :title="themeLabel"
                @click="$emit('toggle-theme')"
            >
                <span aria-hidden="true">{{ dark ? '☀' : '☾' }}</span>
            </button>

            <template v-if="!restoring">
                <details
                    v-if="user"
                    ref="profile"
                    class="customer-profile"
                    @keydown.esc.stop.prevent="closeProfile(true)"
                >
                    <summary ref="trigger" class="profile-avatar" aria-label="My profile" title="My profile">
                        <span aria-hidden="true">{{ initials }}</span>
                    </summary>

                    <div class="profile-popup">
                        <div class="profile-info">
                            <strong>{{ user.name }}</strong>
                            <small v-if="user.email">{{ user.email }}</small>
                        </div>

                        <button class="profile-logout" type="button" :disabled="busy" @click="signOut">
                            Sign out
                        </button>
                    </div>
                </details>

                <button v-else class="secondary" type="button" :disabled="busy" @click="$emit('sign-in')">
                    Sign in
                </button>
            </template>
        </div>
    </header>
</template>

<style scoped>
.customer-topbar {
    position: relative;
    z-index: 2;
}

.topbar-controls {
    display: flex;
    align-items: center;
    gap: .65rem;
}

.theme-toggle,
.profile-avatar {
    display: grid;
    width: 2.5rem;
    height: 2.5rem;
    place-items: center;
    padding: 0;
    border: 1px solid #c8d7ce;
    color: #153b2c;
    background: #fff;
}

.theme-toggle {
    border-radius: .65rem;
    font-size: 1.25rem;
    line-height: 1;
}

.profile-avatar {
    border-radius: 50%;
    background: #c9efd6;
    font-size: .82rem;
    font-weight: 750;
    cursor: pointer;
    list-style: none;
}

.profile-avatar::-webkit-details-marker { display: none; }
.theme-toggle:hover, .profile-avatar:hover { border-color: #31895d; }

.customer-profile {
    position: relative;
}

.profile-popup {
    position: absolute;
    inset-inline-end: 0;
    top: calc(100% + .65rem);
    width: min(15rem, calc(100vw - 2rem));
    padding: .45rem;
    border: 1px solid #d8e2db;
    border-radius: .8rem;
    background: #fff;
    box-shadow: 0 12px 26px #102f2426;
    animation: profile-in 160ms ease-out both;
}

.profile-info {
    display: grid;
    gap: .15rem;
    padding: .65rem;
    border-bottom: 1px solid #d8e2db;
    overflow-wrap: anywhere;
}

.profile-info small { color: #445c50; }

.profile-logout {
    width: 100%;
    margin-top: .3rem;
    padding: .5rem .65rem;
    border: 0;
    background: transparent;
    color: #185a40;
    text-align: start;
}

.profile-logout:hover { background: #e7f3ec; }

@keyframes profile-in {
    from { opacity: 0; translate: 0 -4px; }
    to { opacity: 1; translate: 0 0; }
}

@media (prefers-reduced-motion: reduce) {
    .profile-popup { animation: none; }
}
</style>

<style>
:root[data-customer-theme="dark"] {
    --customer-bg: #101a15;
    --customer-panel: #18271f;
    --customer-field: #1e3026;
    --customer-line: #3b5144;
    --customer-text: #edf6ef;
    --customer-muted: #bbd0c1;
    --customer-accent: #b4e7c6;
    color-scheme: dark;
    color: var(--customer-text);
    background: var(--customer-bg);
}

:root[data-customer-theme="dark"] .dashboard .panel,
:root[data-customer-theme="dark"] .dashboard .dashboard-top,
:root[data-customer-theme="dark"] .customer-topbar .profile-popup {
    border-color: var(--customer-line);
    background: var(--customer-panel);
}

:root[data-customer-theme="dark"] .dashboard :is(p, small, dt, .payment-label),
:root[data-customer-theme="dark"] .customer-login .guest-description {
    color: var(--customer-muted);
}

:root[data-customer-theme="dark"] :is(.dashboard, .customer-login) :is(input, select),
:root[data-customer-theme="dark"] .dashboard button:not(.primary, .welcome-action, .text-button, .profile-logout),
:root[data-customer-theme="dark"] .dashboard .shop-grid .service-list {
    border-color: var(--customer-line);
    color: var(--customer-text);
    background: var(--customer-field);
}

:root[data-customer-theme="dark"] .dashboard .wrap > .stack:has(> .directory-search) {
    --browse-green: var(--customer-accent);
    --browse-line: var(--customer-line);
    --browse-muted: var(--customer-muted);
}

:root[data-customer-theme="dark"] .dashboard :is(.instructions, .feedback, .summary, .form-card, .chip),
:root[data-customer-theme="dark"] .dashboard .shop-card > h2 + p {
    background: var(--customer-field);
    color: var(--customer-text);
}

:root[data-customer-theme="dark"] .dashboard :is(.service-list li, .shop-hours dl div, .booking-row),
:root[data-customer-theme="dark"] .customer-topbar .profile-info {
    border-color: var(--customer-line);
}

:root[data-customer-theme="dark"] .dashboard .feedback.error,
:root[data-customer-theme="dark"] .customer-login .feedback.error {
    background: #3d2327;
    color: #ffc4ca;
}

:root[data-customer-theme="dark"] .dashboard .feedback.success,
:root[data-customer-theme="dark"] .dashboard .text-button,
:root[data-customer-theme="dark"] .customer-topbar .profile-logout,
:root[data-customer-theme="dark"] .customer-login .password-toggle {
    color: var(--customer-accent);
}

:root[data-customer-theme="dark"] .dashboard :is(.primary, .shop-card-footer a),
:root[data-customer-theme="dark"] .dashboard .slot[aria-pressed="true"],
:root[data-customer-theme="dark"] .customer-login .login-primary,
:root[data-customer-theme="dark"] .customer-topbar .profile-avatar {
    border-color: transparent;
    color: #10281a;
    background: var(--customer-accent);
}

:root[data-customer-theme="dark"] .dashboard .shop-card-footer a:hover {
    background: #d0f1dc;
}

:root[data-customer-theme="dark"] .customer-topbar .profile-logout:hover {
    background: var(--customer-field);
}

:root[data-customer-theme="dark"] .customer-login {
    background: var(--customer-bg);
}

:root[data-customer-theme="dark"] .customer-login :is(h1, .login-outline) {
    color: var(--customer-text);
}

:root[data-customer-theme="dark"] .customer-login .login-outline {
    border-color: var(--customer-line);
}

:root[data-customer-theme="dark"] .customer-login .login-divider {
    color: var(--customer-muted);
}

:root[data-customer-theme="dark"] .customer-login .login-divider::before,
:root[data-customer-theme="dark"] .customer-login .login-divider::after {
    background: var(--customer-line);
}
</style>