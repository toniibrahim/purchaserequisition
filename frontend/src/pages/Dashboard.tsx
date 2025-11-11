import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
    Grid,
    Card,
    CardContent,
    Typography,
    Box,
    CircularProgress,
} from '@mui/material';
import {
    Assignment,
    PendingActions,
    CheckCircle,
    AccountBalance,
} from '@mui/icons-material';
import { AppDispatch, RootState } from '../store';
import { fetchMyPRs, fetchPendingApprovals } from '../store/slices/prSlice';
import { fetchBudgetUtilization } from '../store/slices/budgetSlice';

const Dashboard: React.FC = () => {
    const dispatch = useDispatch<AppDispatch>();
    const { user } = useSelector((state: RootState) => state.auth);
    const { myPRs, pendingApprovals, isLoading } = useSelector((state: RootState) => state.pr);

    useEffect(() => {
        dispatch(fetchMyPRs());
        dispatch(fetchPendingApprovals());
        dispatch(fetchBudgetUtilization());
    }, [dispatch]);

    const stats = [
        {
            title: 'My PRs',
            value: myPRs.length,
            icon: <Assignment sx={{ fontSize: 40 }} />,
            color: '#0066cc',
        },
        {
            title: 'Pending Approvals',
            value: pendingApprovals.length,
            icon: <PendingActions sx={{ fontSize: 40 }} />,
            color: '#ff9800',
        },
        {
            title: 'Approved This Month',
            value: myPRs.filter((pr: any) => pr.status === 'Approved').length,
            icon: <CheckCircle sx={{ fontSize: 40 }} />,
            color: '#4caf50',
        },
        {
            title: 'Budget Items',
            value: 0,
            icon: <AccountBalance sx={{ fontSize: 40 }} />,
            color: '#9c27b0',
        },
    ];

    if (isLoading) {
        return (
            <Box display="flex" justifyContent="center" alignItems="center" minHeight="400px">
                <CircularProgress />
            </Box>
        );
    }

    return (
        <Box sx={{ p: 3 }}>
            <Typography variant="h4" gutterBottom>
                Welcome, {user?.fullname}
            </Typography>
            <Typography variant="subtitle1" color="textSecondary" gutterBottom>
                {user?.department} - {user?.role}
            </Typography>

            <Grid container spacing={3} sx={{ mt: 2 }}>
                {stats.map((stat, index) => (
                    <Grid item xs={12} sm={6} md={3} key={index}>
                        <Card>
                            <CardContent>
                                <Box display="flex" alignItems="center" justifyContent="space-between">
                                    <Box>
                                        <Typography color="textSecondary" gutterBottom variant="overline">
                                            {stat.title}
                                        </Typography>
                                        <Typography variant="h3">{stat.value}</Typography>
                                    </Box>
                                    <Box sx={{ color: stat.color }}>{stat.icon}</Box>
                                </Box>
                            </CardContent>
                        </Card>
                    </Grid>
                ))}
            </Grid>

            <Grid container spacing={3} sx={{ mt: 2 }}>
                <Grid item xs={12} md={6}>
                    <Card>
                        <CardContent>
                            <Typography variant="h6" gutterBottom>
                                Recent PRs
                            </Typography>
                            {myPRs.slice(0, 5).map((pr: any) => (
                                <Box key={pr.prid} sx={{ py: 1, borderBottom: '1px solid #eee' }}>
                                    <Typography variant="body1">{pr.prnumber}</Typography>
                                    <Typography variant="body2" color="textSecondary">
                                        {pr.allocationtype}: {pr.allocationcode} - {pr.status}
                                    </Typography>
                                </Box>
                            ))}
                        </CardContent>
                    </Card>
                </Grid>

                <Grid item xs={12} md={6}>
                    <Card>
                        <CardContent>
                            <Typography variant="h6" gutterBottom>
                                Pending Approvals
                            </Typography>
                            {pendingApprovals.slice(0, 5).map((pr: any) => (
                                <Box key={pr.prid} sx={{ py: 1, borderBottom: '1px solid #eee' }}>
                                    <Typography variant="body1">{pr.prnumber}</Typography>
                                    <Typography variant="body2" color="textSecondary">
                                        Requested by: {pr.requestedbyname} - {pr.dayspending} days pending
                                    </Typography>
                                </Box>
                            ))}
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>
        </Box>
    );
};

export default Dashboard;
