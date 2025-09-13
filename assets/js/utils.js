/**
 * Utilities - Funções utilitárias e configurações globais
 * Sistema de e-commerce VitaSeptem
 * 
 * Inclui:
 * - Configurações do Supabase e Stripe
 * - Formatação de moeda (BRL)
 * - Validações (email, telefone)
 * - Máscaras de input (CPF, CNPJ, CEP)
 * - Sistema de alerts/toasts/modais
 * - Funções auxiliares diversas
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// ==================== CONFIGURAÇÕES GLOBAIS ====================

/**
 * Configuração do Supabase
 * Configure as variáveis de ambiente no seu projeto
 */
export const SUPABASE_CONFIG = {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL || 'YOUR_SUPABASE_URL_HERE',
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'YOUR_SUPABASE_ANON_KEY_HERE'
};

/**
 * Configuração do Stripe
 */
export const STRIPE_CONFIG = {
    publishableKey: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || 'YOUR_STRIPE_PUBLISHABLE_KEY_HERE'
};

/**
 * Cliente Supabase global
 */
export const supabase = createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey);

/**
 * Cliente Stripe global
 */
let stripe = null;
export const getStripe = async () => {
    if (!stripe) {
        const stripeModule = await import('https://js.stripe.com/v3/');
        stripe = stripeModule.Stripe(STRIPE_CONFIG.publishableKey);
    }
    return stripe;
};

// ==================== FORMATAÇÃO ====================

/**
 * Formatar valor como moeda brasileira (BRL)
 * @param {number|string} value - Valor a ser formatado
 * @param {boolean} includeSymbol - Se deve incluir o símbolo R$
 * @returns {string} Valor formatado
 */
export const formatCurrency = (value, includeSymbol = true) => {
    const numValue = typeof value === 'string' ? parseFloat(value) : value;
    
    if (isNaN(numValue)) return includeSymbol ? 'R$ 0,00' : '0,00';
    
    const formatted = numValue.toLocaleString('pt-BR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
    
    return includeSymbol ? `R$ ${formatted}` : formatted;
};

/**
 * Converter string de moeda para número
 * @param {string} currencyString - String no formato "R$ 1.234,56"
 * @returns {number} Valor numérico
 */
export const parseCurrency = (currencyString) => {
    if (!currencyString) return 0;
    
    const cleaned = currencyString
        .replace(/[R$\s]/g, '')
        .replace(/\./g, '')
        .replace(/,/g, '.');
    
    return parseFloat(cleaned) || 0;
};

/**
 * Formatar data para o padrão brasileiro
 * @param {Date|string} date - Data a ser formatada
 * @returns {string} Data formatada (dd/mm/aaaa)
 */
export const formatDate = (date) => {
    const dateObj = date instanceof Date ? date : new Date(date);
    
    if (isNaN(dateObj.getTime())) return '';
    
    return dateObj.toLocaleDateString('pt-BR');
};

/**
 * Formatar data e hora para o padrão brasileiro
 * @param {Date|string} date - Data a ser formatada
 * @returns {string} Data e hora formatadas (dd/mm/aaaa hh:mm)
 */
export const formatDateTime = (date) => {
    const dateObj = date instanceof Date ? date : new Date(date);
    
    if (isNaN(dateObj.getTime())) return '';
    
    return dateObj.toLocaleString('pt-BR');
};

// ==================== VALIDAÇÕES ====================

/**
 * Validar email
 * @param {string} email - Email a ser validado
 * @returns {boolean} True se válido
 */
export const isValidEmail = (email) => {
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return regex.test(email);
};

/**
 * Validar telefone brasileiro
 * @param {string} phone - Telefone a ser validado
 * @returns {boolean} True se válido
 */
export const isValidPhone = (phone) => {
    const cleaned = phone.replace(/\D/g, '');
    return cleaned.length === 10 || cleaned.length === 11;
};

/**
 * Validar CPF
 * @param {string} cpf - CPF a ser validado
 * @returns {boolean} True se válido
 */
export const isValidCPF = (cpf) => {
    const cleaned = cpf.replace(/\D/g, '');
    
    if (cleaned.length !== 11) return false;
    if (cleaned === cleaned[0].repeat(11)) return false;
    
    // Validação do primeiro dígito
    let sum = 0;
    for (let i = 0; i < 9; i++) {
        sum += parseInt(cleaned[i]) * (10 - i);
    }
    let remainder = (sum * 10) % 11;
    if (remainder === 10 || remainder === 11) remainder = 0;
    if (remainder !== parseInt(cleaned[9])) return false;
    
    // Validação do segundo dígito
    sum = 0;
    for (let i = 0; i < 10; i++) {
        sum += parseInt(cleaned[i]) * (11 - i);
    }
    remainder = (sum * 10) % 11;
    if (remainder === 10 || remainder === 11) remainder = 0;
    if (remainder !== parseInt(cleaned[10])) return false;
    
    return true;
};

/**
 * Validar CNPJ
 * @param {string} cnpj - CNPJ a ser validado
 * @returns {boolean} True se válido
 */
export const isValidCNPJ = (cnpj) => {
    const cleaned = cnpj.replace(/\D/g, '');
    
    if (cleaned.length !== 14) return false;
    if (cleaned === cleaned[0].repeat(14)) return false;
    
    // Validação do primeiro dígito
    let sum = 0;
    let weight = 2;
    for (let i = 11; i >= 0; i--) {
        sum += parseInt(cleaned[i]) * weight;
        weight = weight === 9 ? 2 : weight + 1;
    }
    let remainder = sum % 11;
    const digit1 = remainder < 2 ? 0 : 11 - remainder;
    
    if (digit1 !== parseInt(cleaned[12])) return false;
    
    // Validação do segundo dígito
    sum = 0;
    weight = 2;
    for (let i = 12; i >= 0; i--) {
        sum += parseInt(cleaned[i]) * weight;
        weight = weight === 9 ? 2 : weight + 1;
    }
    remainder = sum % 11;
    const digit2 = remainder < 2 ? 0 : 11 - remainder;
    
    return digit2 === parseInt(cleaned[13]);
};

/**
 * Validar CEP
 * @param {string} cep - CEP a ser validado
 * @returns {boolean} True se válido
 */
export const isValidCEP = (cep) => {
    const cleaned = cep.replace(/\D/g, '');
    return cleaned.length === 8;
};

// ==================== MÁSCARAS DE INPUT ====================

/**
 * Aplicar máscara de CPF
 * @param {string} value - Valor a ser mascarado
 * @returns {string} Valor com máscara (000.000.000-00)
 */
export const maskCPF = (value) => {
    const cleaned = value.replace(/\D/g, '');
    const match = cleaned.match(/^(\d{0,3})(\d{0,3})(\d{0,3})(\d{0,2})$/);
    
    if (!match) return value;
    
    return [match[1], match[2], match[3], match[4]]
        .filter(Boolean)
        .join('')
        .replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4')
        .replace(/(\d{3})(\d{3})(\d{3})(\d{1})$/, '$1.$2.$3-$4')
        .replace(/(\d{3})(\d{3})(\d{1,3})$/, '$1.$2.$3')
        .replace(/(\d{3})(\d{1,3})$/, '$1.$2')
        .replace(/(\d{1,3})$/, '$1');
};

/**
 * Aplicar máscara de CNPJ
 * @param {string} value - Valor a ser mascarado
 * @returns {string} Valor com máscara (00.000.000/0000-00)
 */
export const maskCNPJ = (value) => {
    const cleaned = value.replace(/\D/g, '');
    return cleaned
        .replace(/(\d{2})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d)/, '$1.$2')
        .replace(/(\d{3})(\d)/, '$1/$2')
        .replace(/(\d{4})(\d)/, '$1-$2')
        .replace(/(-\d{2})\d+?$/, '$1');
};

/**
 * Aplicar máscara de CEP
 * @param {string} value - Valor a ser mascarado
 * @returns {string} Valor com máscara (00000-000)
 */
export const maskCEP = (value) => {
    const cleaned = value.replace(/\D/g, '');
    return cleaned.replace(/(\d{5})(\d)/, '$1-$2');
};

/**
 * Aplicar máscara de telefone
 * @param {string} value - Valor a ser mascarado
 * @returns {string} Valor com máscara ((00) 00000-0000 ou (00) 0000-0000)
 */
export const maskPhone = (value) => {
    const cleaned = value.replace(/\D/g, '');
    
    if (cleaned.length <= 10) {
        return cleaned
            .replace(/(\d{2})(\d)/, '($1) $2')
            .replace(/(\d{4})(\d)/, '$1-$2');
    } else {
        return cleaned
            .replace(/(\d{2})(\d)/, '($1) $2')
            .replace(/(\d{5})(\d)/, '$1-$2')
            .replace(/(-\d{4})\d+?$/, '$1');
    }
};

// ==================== SISTEMA DE NOTIFICAÇÕES ====================

/**
 * Mostrar toast de sucesso
 * @param {string} message - Mensagem a ser exibida
 * @param {number} duration - Duração em ms (padrão: 3000)
 */
export const showSuccessToast = (message, duration = 3000) => {
    showToast(message, 'success', duration);
};

/**
 * Mostrar toast de erro
 * @param {string} message - Mensagem a ser exibida
 * @param {number} duration - Duração em ms (padrão: 5000)
 */
export const showErrorToast = (message, duration = 5000) => {
    showToast(message, 'error', duration);
};

/**
 * Mostrar toast de informação
 * @param {string} message - Mensagem a ser exibida
 * @param {number} duration - Duração em ms (padrão: 3000)
 */
export const showInfoToast = (message, duration = 3000) => {
    showToast(message, 'info', duration);
};

/**
 * Mostrar toast personalizado
 * @param {string} message - Mensagem
 * @param {string} type - Tipo (success, error, info, warning)
 * @param {number} duration - Duração em ms
 */
export const showToast = (message, type = 'info', duration = 3000) => {
    // Remover toasts antigos do mesmo tipo
    const oldToast = document.querySelector(`.toast-${type}`);
    if (oldToast) oldToast.remove();
    
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 20px;
        border-radius: 8px;
        color: white;
        font-weight: 500;
        z-index: 10000;
        transform: translateX(400px);
        transition: transform 0.3s ease;
        max-width: 300px;
        word-wrap: break-word;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
    `;
    
    // Cores por tipo
    const colors = {
        success: '#22c55e',
        error: '#ef4444', 
        info: '#3b82f6',
        warning: '#f59e0b'
    };
    
    toast.style.backgroundColor = colors[type] || colors.info;
    toast.textContent = message;
    
    document.body.appendChild(toast);
    
    // Animação de entrada
    setTimeout(() => toast.style.transform = 'translateX(0)', 100);
    
    // Remoção automática
    setTimeout(() => {
        toast.style.transform = 'translateX(400px)';
        setTimeout(() => toast.remove(), 300);
    }, duration);
    
    // Clique para fechar
    toast.addEventListener('click', () => {
        toast.style.transform = 'translateX(400px)';
        setTimeout(() => toast.remove(), 300);
    });
};

/**
 * Mostrar modal de confirmação
 * @param {string} title - Título do modal
 * @param {string} message - Mensagem
 * @param {string} confirmText - Texto do botão confirmar
 * @param {string} cancelText - Texto do botão cancelar
 * @returns {Promise<boolean>} True se confirmou
 */
export const showConfirmModal = (title, message, confirmText = 'Confirmar', cancelText = 'Cancelar') => {
    return new Promise((resolve) => {
        const modal = document.createElement('div');
        modal.className = 'confirm-modal-overlay';
        modal.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0,0,0,0.5);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 10000;
        `;
        
        const modalContent = document.createElement('div');
        modalContent.className = 'confirm-modal-content';
        modalContent.style.cssText = `
            background: white;
            border-radius: 12px;
            padding: 24px;
            max-width: 400px;
            width: 90%;
            box-shadow: 0 20px 25px -5px rgba(0,0,0,0.1);
        `;
        
        modalContent.innerHTML = `
            <h3 style="margin: 0 0 12px 0; font-size: 18px; font-weight: 600; color: #1f2937;">${title}</h3>
            <p style="margin: 0 0 24px 0; color: #6b7280; line-height: 1.5;">${message}</p>
            <div style="display: flex; gap: 12px; justify-content: flex-end;">
                <button class="cancel-btn" style="
                    padding: 8px 16px;
                    border: 1px solid #d1d5db;
                    background: white;
                    color: #374151;
                    border-radius: 6px;
                    cursor: pointer;
                    font-weight: 500;
                ">${cancelText}</button>
                <button class="confirm-btn" style="
                    padding: 8px 16px;
                    border: none;
                    background: #dc2626;
                    color: white;
                    border-radius: 6px;
                    cursor: pointer;
                    font-weight: 500;
                ">${confirmText}</button>
            </div>
        `;
        
        modal.appendChild(modalContent);
        document.body.appendChild(modal);
        
        const cleanup = () => modal.remove();
        
        modalContent.querySelector('.cancel-btn').addEventListener('click', () => {
            cleanup();
            resolve(false);
        });
        
        modalContent.querySelector('.confirm-btn').addEventListener('click', () => {
            cleanup();
            resolve(true);
        });
        
        modal.addEventListener('click', (e) => {
            if (e.target === modal) {
                cleanup();
                resolve(false);
            }
        });
    });
};

// ==================== UTILITÁRIOS GERAIS ====================

/**
 * Criar slug amigável para URLs
 * @param {string} text - Texto a ser convertido
 * @returns {string} Slug gerado
 */
export const slugify = (text) => {
    return text
        .toString()
        .toLowerCase()
        .trim()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '') // Remove acentos
        .replace(/[^a-z0-9 -]/g, '') // Remove caracteres especiais
        .replace(/\s+/g, '-') // Substitui espaços por hífen
        .replace(/-+/g, '-') // Remove hífens duplicados
        .replace(/^-+|-+$/g, ''); // Remove hífens do início/fim
};

/**
 * Debounce function para otimizar eventos
 * @param {Function} func - Função a ser executada
 * @param {number} wait - Tempo de espera em ms
 * @returns {Function} Função com debounce
 */
export const debounce = (func, wait) => {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
};

/**
 * Throttle function para limitar execuções
 * @param {Function} func - Função a ser executada
 * @param {number} limit - Limite em ms
 * @returns {Function} Função com throttle
 */
export const throttle = (func, limit) => {
    let inThrottle;
    return function(...args) {
        if (!inThrottle) {
            func.apply(this, args);
            inThrottle = true;
            setTimeout(() => inThrottle = false, limit);
        }
    };
};

/**
 * Gerar ID único
 * @returns {string} ID único
 */
export const generateId = () => {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
};

/**
 * Copiar texto para clipboard
 * @param {string} text - Texto a ser copiado
 * @returns {Promise<boolean>} True se copiou com sucesso
 */
export const copyToClipboard = async (text) => {
    try {
        await navigator.clipboard.writeText(text);
        return true;
    } catch (err) {
        // Fallback para navegadores mais antigos
        const textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        textArea.style.opacity = '0';
        document.body.appendChild(textArea);
        textArea.select();
        const success = document.execCommand('copy');
        document.body.removeChild(textArea);
        return success;
    }
};

/**
 * Buscar CEP via API
 * @param {string} cep - CEP para busca
 * @returns {Promise<Object>} Dados do endereço
 */
export const fetchAddressByCEP = async (cep) => {
    const cleanCEP = cep.replace(/\D/g, '');
    
    if (!isValidCEP(cleanCEP)) {
        throw new Error('CEP inválido');
    }
    
    try {
        const response = await fetch(`https://viacep.com.br/ws/${cleanCEP}/json/`);
        const data = await response.json();
        
        if (data.erro) {
            throw new Error('CEP não encontrado');
        }
        
        return {
            street: data.logradouro,
            neighborhood: data.bairro,
            city: data.localidade,
            state: data.uf,
            cep: data.cep
        };
    } catch (error) {
        throw new Error('Erro ao buscar CEP: ' + error.message);
    }
};

/**
 * Aplicar máscaras de input automaticamente
 * @param {HTMLElement} input - Elemento input
 * @param {string} maskType - Tipo da máscara (cpf, cnpj, cep, phone)
 */
export const applyInputMask = (input, maskType) => {
    const masks = {
        cpf: maskCPF,
        cnpj: maskCNPJ,
        cep: maskCEP,
        phone: maskPhone
    };
    
    if (!masks[maskType]) return;
    
    input.addEventListener('input', (e) => {
        const value = e.target.value;
        const maskedValue = masks[maskType](value);
        e.target.value = maskedValue;
    });
};

/**
 * Inicializar máscaras automáticas baseadas em data-attributes
 */
export const initAutoMasks = () => {
    document.querySelectorAll('[data-mask]').forEach(input => {
        const maskType = input.dataset.mask;
        applyInputMask(input, maskType);
    });
};

/**
 * Helper para trabalhar com localStorage de forma segura
 */
export const storage = {
    /**
     * Salvar item no localStorage
     * @param {string} key - Chave
     * @param {*} value - Valor a ser salvo
     */
    set(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch (error) {
            console.error('Erro ao salvar no localStorage:', error);
        }
    },
    
    /**
     * Recuperar item do localStorage
     * @param {string} key - Chave
     * @param {*} defaultValue - Valor padrão se não encontrar
     * @returns {*} Valor recuperado
     */
    get(key, defaultValue = null) {
        try {
            const item = localStorage.getItem(key);
            return item ? JSON.parse(item) : defaultValue;
        } catch (error) {
            console.error('Erro ao ler do localStorage:', error);
            return defaultValue;
        }
    },
    
    /**
     * Remover item do localStorage
     * @param {string} key - Chave
     */
    remove(key) {
        try {
            localStorage.removeItem(key);
        } catch (error) {
            console.error('Erro ao remover do localStorage:', error);
        }
    },
    
    /**
     * Limpar todo o localStorage
     */
    clear() {
        try {
            localStorage.clear();
        } catch (error) {
            console.error('Erro ao limpar localStorage:', error);
        }
    }
};

// ==================== INICIALIZAÇÃO ====================

/**
 * Inicializar utilitários quando o DOM carregar
 */
document.addEventListener('DOMContentLoaded', () => {
    initAutoMasks();
});

// Exportar configurações para uso global
window.VitaSeptem = {
    supabase,
    getStripe,
    formatCurrency,
    parseCurrency,
    formatDate,
    formatDateTime,
    isValidEmail,
    isValidPhone,
    isValidCPF,
    isValidCNPJ,
    isValidCEP,
    maskCPF,
    maskCNPJ,
    maskCEP,
    maskPhone,
    showSuccessToast,
    showErrorToast,
    showInfoToast,
    showConfirmModal,
    slugify,
    debounce,
    throttle,
    generateId,
    copyToClipboard,
    fetchAddressByCEP,
    applyInputMask,
    storage
};