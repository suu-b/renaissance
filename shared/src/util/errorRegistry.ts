export const Errors = {
    PROJECTS_SEARCH_FAILED: {
        code: "PROJECTS_SEARCH_FAILED",
        message: "Failed to search projects.",
    },

    PROJECT_GET_FAILED: {
        code: "PROJECTS_GET_FAILED",
        message: "Failed to get user by ID.",
    },

    PROJECT_CREATE_FAILED: {
        code: "PROJECT_CREATE_FAILED",
        message: "Failed to create project.",
    },

    PROJECT_UPDATE_FAILED: {
        code: "PROJECT_UPDATE_FAILED",
        message: "Failed to update project.",
    },

    PROJECT_NOT_FOUND: {
        code: "PROJECT_NOT_FOUND",
        message: "Project not found.",
    },

    PROJECT_PUBLISH_FAILED: {
        code: "PROJECT_PUBLISH_FAILED",
        message: "Failed to publish project.",
    },

    PROJECT_PUBLISH_FORBIDDEN: {
        code: "PROJECT_PUBLISH_FORBIDDEN",
        message: "You do not have permission to make changes to this project.",
    },

    PROJECT_ACCESS_DENIED: {
        code: "PROJECT_ACCESS_DENIED",
        message: "You do not have permission to read this project.",
    },

    CHAPTER_CREATE_FAILED: {
        code: "CHAPTER_CREATE_FAILED",
        message: "Failed to create chapter.",
    },

    CHAPTER_UPDATE_FAILED: {
        code: "CHAPTER_UPDATE_FAILED",
        message: "Failed to update chapter.",
    },

    CHAPTER_GET_FAILED: {
        code: "CHAPTER_GET_FAILED",
        message: "Failed to get chapter.",
    },

    CHAPTER_NOT_FOUND: {
        code: "CHAPTER_NOT_FOUND",
        message: "Chapter not found.",
    },

    USERS_SEARCH_FAILED: {
        code: "USERS_SEARCH_FAILED",
        message: "Failed to search users.",
    },

    USER_GET_FAILED: {
        code: "USERS_GET_FAILED",
        message: "Failed to get user by ID.",
    },

    USER_NOT_FOUND: {
        code: "USER_NOT_FOUND",
        message: "User not found.",
    },

    USER_REGISTRATION_FAILED: {
        code: "USER_REGISTRATION_FAILED",
        message: "Failed to register the user"
    },

    USER_LOGIN_FAILED: {
        code: "USER_LOGIN_FAILED",
        message: "Failed to log in user"
    },

    USER_REFRESH_FAILED: {
        code: "USER_REFRESH_FAILED",
        message: "Failed to refresh user session"
    },

    UNAUTHORIZED: {
        code: "UNAUTHORIZED",
        message: "Unauthorized access"
    },

    CHAPTER_SAVE_FAILED: {
        code: "CHAPTER_SAVE_FAILED",
        message: "Failed to save chapter"
    },

    CHAPTER_DELETE_FAILED: {
        code: "CHAPTER_DELETE_FAILED",
        message: "Failed to delete chapter"
    },

    PROJECT_DELETE_FAILED: {
        code: "PROJECT_DELETE_FAILED",
        message: "Failed to delete project"
    },

    INTERNAL_SERVER_ERROR: {
        code: "INTERNAL_SERVER_ERROR",
        message: "An internal server error occurred"
    },

    INVALID_REQUEST: {
        code: "INVALID_REQUEST",
        message: "Invalid request parameters"
    },

    RESOURCE_NOT_FOUND: {
        code: "RESOURCE_NOT_FOUND",
        message: "Requested resource was not found"
    },

    BRANCH_ALREADY_EXISTS: {
        code: "BRANCH_ALREADY_EXISTS",
        message: "Branch already exists"
    },

    BRANCH_NOT_FOUND: {
        code: "BRANCH_NOT_FOUND",
        message: "Branch not found"
    },

    BRANCH_CREATE_FAILED: {
        code: "BRANCH_CREATE_FAILED",
        message: "Failed to create branch"
    },

    BRANCH_DELETE_FAILED: {
        code: "BRANCH_DELETE_FAILED",
        message: "Failed to delete branch"
    },

    BRANCH_DIFF_FAILED: {
        code: "BRANCH_DIFF_FAILED",
        message: "Failed to compare branches"
    },

    BRANCH_MERGE_FAILED: {
        code: "BRANCH_MERGE_FAILED",
        message: "Failed to merge branches"
    },

    CANNOT_DELETE_DEFAULT_BRANCH: {
        code: "CANNOT_DELETE_DEFAULT_BRANCH",
        message: "Cannot delete the default branch"
    },

    WORKSPACE_NOT_FOUND: {
        code: "WORKSPACE_NOT_FOUND",
        message: "Workspace not found"
    },

    WORKSPACE_FS_DEL_FAILED: {
        code: "WORKSPACE_FS_DEL_FAILED",
        message: "Failed to delete workspace directory"
    },

    WORKSPACE_DEL_FAILED: {
        code: "WORKSPACE_DEL_FAILED",
        message: "Failed to delete workspace"
    },

    CANNOT_DELETE_LAST_WORKSPACE: {
        code: "CANNOT_DELETE_LAST_WORKSPACE",
        message: "At least one workspace is required"
    },

    NOTE_NOT_FOUND: {
        code: "NOTE_NOT_FOUND",
        message: "Note not found"
    },

    NOTE_CREATE_FAILED: {
        code: "NOTE_CREATE_FAILED",
        message: "Failed to create note"
    },

    NOTE_DELETE_FAILED: {
        code: "NOTE_DELETE_FAILED",
        message: "Failed to delete note"
    }
} as const;