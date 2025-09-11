// Type declarations for mobile API service

// Global variables for React Native
declare var __DEV__: boolean;

declare module '@react-native-async-storage/async-storage' {
  class AsyncStorage {
    static getItem(key: string): Promise<string | null>;
    static setItem(key: string, value: string): Promise<void>;
    static removeItem(key: string): Promise<void>;
    static clear(): Promise<void>;
    static getAllKeys(): Promise<string[]>;
    static multiGet(keys: string[]): Promise<Array<[string, string | null]>>;
    static multiSet(keyValuePairs: Array<[string, string]>): Promise<void>;
    static multiRemove(keys: string[]): Promise<void>;
  }
  export default AsyncStorage;
}

declare module 'expo-constants' {
  interface ExpoConfig {
    extra?: {
      API_BASE_URL?: string;
      ENVIRONMENT?: string;
    };
    version?: string;
  }

  interface ConstantsType {
    expoConfig?: ExpoConfig;
  }

  const Constants: ConstantsType;
  export default Constants;
}

export {};