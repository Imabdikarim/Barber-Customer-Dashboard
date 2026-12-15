<script setup>
import { nextTick, onBeforeUnmount, ref } from 'vue';
import { api, errorMessage } from './api';
import loginPhoto from './assets/loginImg.png';

const emit = defineEmits(['session', 'guest']);

const register = ref(false);
const heading = ref(null);
const name = ref('');
const email = ref('');
const password = ref('');
const confirmation = ref('');
const showPassword = ref(false);
const busy = ref(false);
const error = ref('');
let request;

function switchMode() {
    register.value = !register.value;
    password.value = '';
    confirmation.value = '';
    showPassword.value = false;
    error.value = '';
    nextTick(() => heading.value?.focus());
}

async function submit() {
    if (busy.value) return;

    error.value = '';

    if (register.value && password.value !== confirmation.value) {
        error.value = 'The passwords do not match.';
        return;
    }

    const controller = request = new AbortController();
    busy.value = true;

    try {
        const credentials = { email: email.value, password: password.value };
        const payload = register.value
            ? { ...credentials, name: name.value, password_confirmation: confirmation.value }
            : credentials;

        const { data } = await api.post(
            register.value ? '/customer/register' : '/customer/login',
            payload,
            { signal: controller.signal },
        );

        if (!controller.signal.aborted) emit('session', data);
    } catch (failure) {
        if (!controller.signal.aborted) error.value = errorMessage(failure);
    } finally {
        if (!controller.signal.aborted) busy.value = false;
    }
}

onBeforeUnmount(() => request?.abort());
</script>

<template>
    <main class="customer-login">
        <div class="login-visual">
            <div class="login-brand">
                <span class="login-mark" aria-hidden="true">✂</span>
                Barber Booking
            </div>

            <div class="login-photo-frame">
                <img class="login-photo" :src="loginPhoto" alt="" fetchpriority="high">
            </div>
        </div>

        <div class="login-side">
            <div class="login-content">
                <h1 ref="heading" tabindex="-1">{{ register ? 'Create an account' : 'Sign in' }}</h1>

                <form :aria-busy="busy" @submit.prevent="submit">
                    <fieldset class="login-fields" :disabled="busy">
                        <label v-if="register">
                            Name
                            <input v-model.trim="name" name="name" autocomplete="name" maxlength="120" required>
                        </label>

                        <label>
                            Email address
                            <input v-model.trim="email" name="email" type="email" autocomplete="username"
                                   maxlength="255" placeholder="name@example.com" required>
                        </label>

                        <div class="password-field">
                            <label for="customer-password">Password</label>
                            <div class="password-control">
                                <input
                                    id="customer-password"
                                    v-model="password"
                                    name="password"
                                    :type="showPassword ? 'text' : 'password'"
                                    :autocomplete="register ? 'new-password' : 'current-password'"
                                    :minlength="register ? 12 : undefined"
                                    required
                                >
                                <button
                                    class="password-toggle"
                                    type="button"
                                    aria-controls="customer-password"
                                    :aria-label="showPassword ? 'Hide password' : 'Show password'"
                                    @click="showPassword = !showPassword"
                                >
                                    {{ showPassword ? 'Hide' : 'Show' }}
                                </button>
                            </div>
                        </div>

                        <label v-if="register">
                            Confirm password
                            <input v-model="confirmation" name="password_confirmation" type="password"
                                   autocomplete="new-password" required>
                        </label>

                        <p v-if="error" class="feedback error" role="alert">{{ error }}</p>

                        <button class="login-button login-primary" type="submit">
                            {{ busy ? 'Please wait…' : register ? 'Create account' : 'Sign in' }}
                        </button>
                    </fieldset>
                </form>

                <button class="login-button login-outline" type="button" :disabled="busy" @click="switchMode">
                    {{ register ? 'Back to sign in' : 'Create an account' }}
                </button>

                <div class="login-divider" aria-hidden="true"><span>or</span></div>

                <button class="login-button login-guest" type="button" :disabled="busy" @click="$emit('guest')">
                    Continue as guest
                </button>
                <p class="guest-description">Browse shops, services, and available times.</p>
            </div>
        </div>
    </main>
</template>

<style scoped>
.customer-login {
    --forest: #102f24;
    --mint: #c9efd6;
    display: grid;
    grid-template-columns: minmax(0, 44fr) minmax(0, 56fr);
    min-height: 100svh;
    padding: 0;
    background: #f3f6f2;
}

.login-visual {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    gap: clamp(1rem, 3vw, 2.35rem);
    padding: clamp(1rem, 3vw, 2.5rem);
    background: var(--forest);
    color: #fff;
}

.login-brand {
    display: flex;
    align-items: center;
    gap: .7rem;
    font-size: clamp(1.1rem, 2.6vw, 1.8rem);
    font-weight: 750;
    letter-spacing: -.035em;
}

.login-mark {
    display: grid;
    place-items: center;
    width: 2.4rem;
    height: 2.4rem;
    border-radius: .65rem;
    background: var(--mint);
    color: var(--forest);
}

.login-photo-frame {
    position: relative;
    min-height: 0;
    overflow: hidden;
    border-radius: 1.25rem;
}

.login-photo {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: center 55%;
    animation: photo-in 620ms ease-out both;
}

.login-side {
    display: grid;
    place-items: center;
    padding: clamp(1.3rem, 5vw, 4rem);
}

.login-content {
    width: min(100%, 29rem);
    animation: form-in 420ms 60ms ease-out both;
}

.login-content h1 {
    margin-bottom: 1.7rem;
    color: var(--forest);
    font-size: clamp(2.35rem, 5vw, 3.65rem);
}

.login-fields {
    grid-template-columns: minmax(0, 1fr);
    gap: 1rem;
}

.login-fields input {
    min-height: 3.15rem;
    border-color: #adc0b5;
}

.password-field {
    display: grid;
    gap: .3rem;
}

.password-control {
    position: relative;
}

.password-control input { padding-inline-end: 4rem; }

.password-toggle {
    position: absolute;
    inset-inline-end: .4rem;
    top: 50%;
    translate: 0 -50%;
    padding: .35rem .55rem;
    border: 0;
    background: transparent;
    color: #185a40;
    font-size: .83rem;
}

.login-button {
    width: 100%;
    min-height: 3.15rem;
    border-radius: .7rem;
}

.login-primary {
    margin-top: .45rem;
    background: var(--forest);
    border-color: var(--forest);
    color: #fff;
}

.login-outline {
    margin-top: .65rem;
    border-color: var(--forest);
    background: transparent;
    color: var(--forest);
}

.login-divider {
    display: flex;
    align-items: center;
    gap: .75rem;
    margin-block: 1.05rem;
    color: #52665a;
    font-size: .88rem;
}

.login-divider::before,
.login-divider::after {
    flex: 1;
    height: 1px;
    background: #c8d4cc;
    content: '';
}

.login-guest {
    border-color: transparent;
    background: var(--mint);
    color: var(--forest);
}

.guest-description {
    margin: .6rem 0 0;
    text-align: center;
    font-size: .9rem;
}

@keyframes photo-in {
    from { opacity: 0; }
    to { opacity: 1; }
}

@keyframes form-in {
    from { opacity: 0; translate: 0 8px; }
    to { opacity: 1; translate: 0 0; }
}

@media (max-width: 48rem) {
    .customer-login {
        grid-template-columns: minmax(0, 1fr);
        grid-template-rows: auto 1fr;
    }

    .login-visual {
        grid-template-rows: auto clamp(6rem, 20svh, 12rem);
        gap: .75rem;
    }

    .login-photo-frame { border-radius: .85rem; }
    .login-photo { object-position: center 57%; }
    .login-side { place-items: start center; }
    .login-content h1 { margin-bottom: 1rem; }
}

@media (prefers-reduced-motion: reduce) {
    .login-photo,
    .login-content { animation: none; }
}
</style>