import React, { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { FiUser, FiFolder, FiChevronRight, FiCheck } from "react-icons/fi"

import { useWorkspace } from "../context/WorkspaceContext"
import { useAuth } from "../context/AuthContext"

import Page from "../components/layout/Page"
import Button from "../components/ui/Button"
import Typography from "../components/ui/Typography"

interface UserOption {
    id: string;
    displayName?: string;
    username?: string;
    name?: string;
}

interface WorkspaceOption {
    id: string;
    name: string;
    path?: string;
    status?: string;
}

interface StartupSummary {
    user: { id: string; name: string };
    workspace: { id: string; name: string; path: string };
    serverPort: number;
}

export default function Welcome(): React.JSX.Element {
    const { setWorkspacePath } = useWorkspace();
    const { setUser } = useAuth();
    const navigate = useNavigate();

    const [status, setStatus] = useState<'idle' | 'running' | 'prompt_user' | 'prompt_workspace' | 'ready' | 'error'>('idle');
    const [statusMessage, setStatusMessage] = useState<string>('Getting your space ready...');
    const [errorMessage, setErrorMessage] = useState<string>('');

    const [userOptions, setUserOptions] = useState<UserOption[]>([]);
    const [workspaceOptions, setWorkspaceOptions] = useState<WorkspaceOption[]>([]);
    const [startupResult, setStartupResult] = useState<StartupSummary | null>(null);

    useEffect(() => {
        const cleanUpUser = window.api.onSelectUser((users: UserOption[]) => {
            setUserOptions(users);
            setStatus('prompt_user');
            setStatusMessage('Choose your author profile');
        });

        const cleanUpWorkspaces = window.api.onSelectWorkspace((workspaces: WorkspaceOption[]) => {
            setWorkspaceOptions(workspaces);
            setStatus('prompt_workspace');
            setStatusMessage('Choose a workspace to open');
        });

        window.api.notifyRendererReady?.();

        return () => {
            cleanUpUser();
            cleanUpWorkspaces();
        };
    }, []);

    const handleStart = async () => {
        setStatus('running');
        setStatusMessage('Opening Renaissance...');
        setErrorMessage('');

        try {
            const result = await window.api.startUp();
            setStartupResult(result);
            if (result.user) {
                setUser({
                    id: result.user.id,
                    username: result.user.name || 'Author',
                    name: result.user.name || 'Author',
                    email: '',
                    location: '',
                    projectCount: 0
                });
            }
            if (result.workspace?.path) {
                setWorkspacePath(result.workspace.path);
            }
            setStatus('ready');
            setStatusMessage('Ready');
        } catch (error) {
            console.error('Startup failed:', error);
            setStatus('error');
            setErrorMessage(error instanceof Error ? error.message : 'Unable to start. Please try again.');
        }
    };

    const handleSelectUser = (userId: string) => {
        setStatus('running');
        setStatusMessage('Signing in...');
        window.api.submitUserChoice(userId);
    };

    const handleSelectWorkspace = (workspace: { id: string; name: string }) => {
        setStatus('running');
        setStatusMessage('Loading your workspace...');
        window.api.submitWorkspaceChoice(workspace);
    };

    const handleEnterDashboard = () => {
        window.api.maximizeWindow();
        navigate("/dashboard");
    };

    const isPrompting = status === 'prompt_user' || status === 'prompt_workspace';

    return (
        <Page alignment="center">
            <div className={`flex flex-col gap-3 ${isPrompting ? 'w-full max-w-md' : 'max-w-[50vw]'}`}>
                {!isPrompting && (
                    <>
                        <Typography variant="h1">Renaissance</Typography>

                        <Typography variant="lead" className="text-muted-foreground">
                            A bower for thee. A quiet place for thought, creation, and things worth keeping.
                        </Typography>
                    </>
                )}

                {status === 'idle' && (
                    <div className="flex flex-col gap-6 mt-8">
                        <div className="h-px bg-foreground/10 w-full"></div>
                        <div className="flex justify-start items-center gap-4">
                            <Button
                                variant="primary"
                                size="sm"
                                onClick={handleStart}
                            >
                                Start
                            </Button>
                        </div>
                    </div>
                )}

                {status === 'running' && (
                    <div className="flex flex-col gap-4 w-full mt-8">
                        <div className="flex items-center gap-4">
                            <div className="animate-spin h-5 w-5 border-2 border-foreground/30 border-t-foreground rounded-full" />
                            <Typography variant="muted" className="transition-all duration-300">
                                {statusMessage}
                            </Typography>
                        </div>
                        <div className="h-1 bg-foreground/10 rounded-full overflow-hidden w-56">
                            <div className="h-full bg-current animate-pulse rounded-full" style={{ width: '70%' }}></div>
                        </div>
                    </div>
                )}

                {status === 'prompt_user' && (
                    <div className="flex flex-col gap-4 w-full mt-6">
                        <div>
                            <Typography variant="h3" className="text-lg font-medium">
                                Choose an account
                            </Typography>
                            <Typography variant="muted" className="text-xs mt-1">
                                Select a profile to continue to Renaissance
                            </Typography>
                        </div>

                        <div className="flex flex-col divide-y divide-foreground/10 border border-foreground/15 rounded-xl overflow-hidden bg-foreground/[0.02]">
                            {userOptions.map((user) => {
                                const displayName = user.displayName || user.username || user.name || 'Author';
                                return (
                                    <button
                                        key={user.id}
                                        type="button"
                                        onClick={() => handleSelectUser(user.id)}
                                        className="flex items-center gap-4 p-4 text-left transition-colors duration-200 hover:bg-foreground/5 cursor-pointer group focus:outline-none focus:bg-foreground/5"
                                    >
                                        <div className="w-10 h-10 rounded-full bg-foreground/10 flex items-center justify-center shrink-0 text-foreground/70 group-hover:bg-foreground/15 transition-colors">
                                            <FiUser className="w-5 h-5" />
                                        </div>
                                        <div className="flex flex-col min-w-0 flex-1">
                                            <span className="font-medium text-sm text-foreground truncate">
                                                {displayName}
                                            </span>
                                            {user.username && user.displayName && user.username !== user.displayName && (
                                                <span className="text-xs text-muted-foreground truncate">
                                                    @{user.username}
                                                </span>
                                            )}
                                        </div>
                                        <FiChevronRight className="w-4 h-4 text-foreground/40 group-hover:text-foreground/80 group-hover:translate-x-0.5 transition-all" />
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                )}

                {status === 'prompt_workspace' && (
                    <div className="flex flex-col gap-4 w-full mt-6">
                        <div>
                            <Typography variant="h3" className="text-lg font-medium">
                                Choose a workspace
                            </Typography>
                            <Typography variant="muted" className="text-xs mt-1">
                                Select where your manuscripts and notes are stored
                            </Typography>
                        </div>

                        <div className="flex flex-col divide-y divide-foreground/10 border border-foreground/15 rounded-xl overflow-hidden bg-foreground/[0.02]">
                            {workspaceOptions.map((ws) => (
                                <button
                                    key={ws.id}
                                    type="button"
                                    onClick={() => handleSelectWorkspace({ id: ws.id, name: ws.name })}
                                    className="flex items-center gap-4 p-4 text-left transition-colors duration-200 hover:bg-foreground/5 cursor-pointer group focus:outline-none focus:bg-foreground/5"
                                >
                                    <div className="w-10 h-10 rounded-full bg-foreground/10 flex items-center justify-center shrink-0 text-foreground/70 group-hover:bg-foreground/15 transition-colors">
                                        <FiFolder className="w-5 h-5" />
                                    </div>
                                    <div className="flex flex-col min-w-0 flex-1">
                                        <span className="font-medium text-sm text-foreground truncate">
                                            {ws.name}
                                        </span>
                                        <span className="text-xs text-muted-foreground">
                                            Workspace
                                        </span>
                                    </div>
                                    <FiChevronRight className="w-4 h-4 text-foreground/40 group-hover:text-foreground/80 group-hover:translate-x-0.5 transition-all" />
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {status === 'ready' && startupResult && (
                    <div className="flex flex-col items-start gap-5 w-full mt-8 animate-fade-in">
                        <div className="flex items-center gap-3">
                            <div className="w-7 h-7 rounded-full bg-foreground/10 flex items-center justify-center text-foreground">
                                <FiCheck className="w-4 h-4" />
                            </div>
                            <Typography variant="p" className="text-sm font-medium">
                                Ready to write, {startupResult.user.name}
                            </Typography>
                        </div>

                        <div className="flex justify-start items-center">
                            <Button
                                variant="primary"
                                size="sm"
                                onClick={handleEnterDashboard}
                            >
                                Continue to Dashboard
                            </Button>
                        </div>
                    </div>
                )}

                {status === 'error' && (
                    <div className="flex flex-col items-center gap-4 mt-4 text-center">
                        <Typography variant="muted" className="text-red-400 text-sm">
                            {errorMessage}
                        </Typography>
                        <Button
                            variant="secondary"
                            size="sm"
                            onClick={handleStart}
                        >
                            Try Again
                        </Button>
                    </div>
                )}
            </div>
        </Page>
    );
}
