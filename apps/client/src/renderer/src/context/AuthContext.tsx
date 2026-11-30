import {
    createContext,
    useContext,
    useState,
} from "react";

import { AuthContextType, AuthProviderProps, UserProfile } from "../types/auth";

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: AuthProviderProps) {
    const [authenticated, setAuthenticated] = useState<boolean>(false);
    const [user, setUser] = useState<UserProfile | null>(null);
    const [email, setEmail] = useState<string | null>(null);

    async function checkAuth() {
        // No-op: Auth is resolved via Startup reconciliation
    }

    async function setAuthenticatedUser(_newEmail: string) {
        // No-op
    }

    async function logout() {
        setAuthenticated(false);
        setUser(null);
        setEmail(null);
    }

    return (
        <AuthContext.Provider value={{ authenticated, user, checkAuth, setAuthenticatedUser, setUser, logout, email }}>
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
    const context = useContext(AuthContext);

    if (!context) {
        throw new Error("useAuth must be used inside AuthProvider");
    }

    return context;
}

