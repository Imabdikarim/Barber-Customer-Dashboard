<script setup>
import { ref } from 'vue';
import { api, errorMessage } from './api';

const emit = defineEmits(['session', 'close']);
const register = ref(false);
const name = ref('');
const email = ref('');
const password = ref('');
const confirmation = ref('');
const busy = ref(false);
const error = ref('');

async function submit() {
    if (busy.value) return;
    error.value = '';
    busy.value = true;

    try {
        const credentials = { email: email.value, password: password.value };
        const payload = register.value
            ? { ...credentials, name: name.value, password_confirmation: confirmation.value }
            : credentials;
        const { data } = await api.post(register.value ? '/customer/register' : '/customer/login', payload);
        emit('session', data);
    } catch (failure) {
        error.value = errorMessage(failure);
    } finally {
        busy.value = false;
    }
}
</script>

<template>
    <form class="panel account" @submit.prevent="submit">
        <h2>{{ register ? 'Create an account' : 'Sign in to your account' }}</h2>
        <fieldset class="stack" :disabled="busy">
            <label v-if="register">Name<input v-model.trim="name" autocomplete="name" maxlength="120" required></label>
            <label>Email<input v-model.trim="email" type="email" autocomplete="username" maxlength="255" required></label>
            <label>
                Password
                <input v-model="password" type="password" :autocomplete="register ? 'new-password' : 'current-password'"
                       :minlength="register ? 12 : undefined" required>
            </label>
            <label v-if="register">
                Confirm password
                <input v-model="confirmation" type="password" autocomplete="new-password" required>
            </label>
            <p v-if="error" class="error" role="alert">{{ error }}</p>
            <div class="actions">
                <button class="primary">{{ busy ? 'Please wait…' : register ? 'Create account' : 'Sign in' }}</button>
                <button type="button" @click="register = !register; error = ''">
                    {{ register ? 'Already have an account?' : 'Create an account' }}
                </button>
                <button type="button" @click="$emit('close')">Close</button>
            </div>
        </fieldset>
    </form>
</template>
