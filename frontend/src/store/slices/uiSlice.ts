import { createSlice, PayloadAction } from '@reduxjs/toolkit';

interface UIState {
    sidebarOpen: boolean;
    currentPage: string;
    snackbar: {
        open: boolean;
        message: string;
        severity: 'success' | 'error' | 'warning' | 'info';
    };
    loading: boolean;
}

const initialState: UIState = {
    sidebarOpen: true,
    currentPage: 'dashboard',
    snackbar: {
        open: false,
        message: '',
        severity: 'info',
    },
    loading: false,
};

const uiSlice = createSlice({
    name: 'ui',
    initialState,
    reducers: {
        toggleSidebar: (state) => {
            state.sidebarOpen = !state.sidebarOpen;
        },
        setCurrentPage: (state, action: PayloadAction<string>) => {
            state.currentPage = action.payload;
        },
        showSnackbar: (
            state,
            action: PayloadAction<{
                message: string;
                severity?: 'success' | 'error' | 'warning' | 'info';
            }>
        ) => {
            state.snackbar = {
                open: true,
                message: action.payload.message,
                severity: action.payload.severity || 'info',
            };
        },
        hideSnackbar: (state) => {
            state.snackbar.open = false;
        },
        setLoading: (state, action: PayloadAction<boolean>) => {
            state.loading = action.payload;
        },
    },
});

export const { toggleSidebar, setCurrentPage, showSnackbar, hideSnackbar, setLoading } =
    uiSlice.actions;
export default uiSlice.reducer;
