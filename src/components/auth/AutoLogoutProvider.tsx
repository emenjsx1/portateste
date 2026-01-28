import React, { createContext, useContext, useEffect, useRef } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

const INACTIVITY_LIMIT = 5 * 60 * 1000; // 5 minutes in milliseconds
const WARNING_LIMIT = 4 * 60 * 1000; // 4 minutes (1 minute before logout)

const AutoLogoutContext = createContext<null>(null);

export const AutoLogoutProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const { user, signOut } = useAuth();
    const navigate = useNavigate();
    const logoutTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const warningTimeoutRef = useRef<NodeJS.Timeout | null>(null);

    const clearTimeouts = () => {
        if (logoutTimeoutRef.current) clearTimeout(logoutTimeoutRef.current);
        if (warningTimeoutRef.current) clearTimeout(warningTimeoutRef.current);
    };

    const resetTimer = () => {
        if (!user) return;

        clearTimeouts();
        // console.log('Resetting inactivity timer for 5 minutes...');

        // Warning timer
        warningTimeoutRef.current = setTimeout(() => {
            if (user) {
                // console.log('Inactivity warning triggered.');
                toast.warning("Sessão expirando", {
                    description: "A sua sessão irá terminar em 1 minuto por inatividade.",
                    duration: 10000,
                    action: {
                        label: "Continuar Logado",
                        onClick: () => resetTimer()
                    }
                });
            }
        }, WARNING_LIMIT);

        // Final logout timer
        logoutTimeoutRef.current = setTimeout(() => {
            // console.log('Inactivity limit reached. Triggering logout.');
            handleLogout();
        }, INACTIVITY_LIMIT);
    };

    const handleLogout = async () => {
        if (user) {
            console.log('User inactive for 5 minutes. Logging out...');
            await signOut();
            toast.error("Sessão Terminada", {
                description: "A sua sessão foi encerrada por inatividade."
            });
            navigate('/');
        }
    };

    useEffect(() => {
        if (!user) {
            clearTimeouts();
            return;
        }

        const events = [
            'mousedown',
            'mousemove',
            'keypress',
            'scroll',
            'touchstart',
            'click',
            'wheel',
            'visibilitychange'
        ];

        const handleActivity = () => {
            // Only reset if we are not already in the "warning" state or just do it anyway to be safe
            resetTimer();
        };

        events.forEach(event => {
            window.addEventListener(event, handleActivity);
        });

        resetTimer();

        return () => {
            clearTimeouts();
            events.forEach(event => {
                window.removeEventListener(event, handleActivity);
            });
        };
    }, [user]);

    return (
        <AutoLogoutContext.Provider value={null}>
            {children}
        </AutoLogoutContext.Provider>
    );
};

export const useAutoLogout = () => useContext(AutoLogoutContext);
