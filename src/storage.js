import * as SecureStore from 'expo-secure-store';

export const saveToken = (token) => SecureStore.setItemAsync('token', token);
export const getToken = () => SecureStore.getItemAsync('token');
export const removeToken = () => SecureStore.deleteItemAsync('token');

export const saveShopName = (name) => SecureStore.setItemAsync('shopName', name || '');
export const getShopName = () => SecureStore.getItemAsync('shopName');