#!/usr/bin/env node
/**
 * Funnel Analyzer API Server
 * Analyzes Marketing → System → Sales bottlenecks
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const MarketingAnalyzer = require('./analyzers/MarketingAnalyzer');
const SystemAnalyzer = require('./analyzers/SystemAnalyzer');
const SalesAnalyzer = require('./analyzers/SalesAnalyzer');
const BottleneckDetector = require('./analyzers/BottleneckDetector');

const app = express();
const PORT = process.env.PORT || 3000;

// Security middleware
app.use(helmet());
app.use(cors({ origin: process.env.FRONTEND_URL || '*' }));
app.use(compression());
app.use(express.json({ limit: '10mb' }));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { error: 'Too many requests, please try again later.' }
});
app.use('/api/', limiter);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

// ==========================================
// MARKETING ANALYSIS ENDPOINTS
// ==========================================

// Analyze Meta Ads performance
app.post('/api/analyze/marketing', async (req, res) => {
  try {
    const { accountId, dateRange = 'last_30_days' } = req.body;
    
    if (!accountId) {
      return res.status(400).json({ error: 'accountId is required' });
    }
    
    const analyzer = new MarketingAnalyzer(process.env.META_ACCESS_TOKEN);
    const analysis = await analyzer.analyzeAccount(accountId, dateRange);
    
    res.json({
      success: true,
      data: analysis,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Marketing analysis error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get campaign comparison
app.post('/api/analyze/marketing/campaigns', async (req, res) => {
  try {
    const { accountId, campaignIds, dateRange = 'last_30_days' } = req.body;
    
    const analyzer = new MarketingAnalyzer(process.env.META_ACCESS_TOKEN);
    const comparison = await analyzer.compareCampaigns(accountId, campaignIds, dateRange);
    
    res.json({ success: true, data: comparison });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// SYSTEM ANALYSIS ENDPOINTS (GoHighLevel)
// ==========================================

// Analyze funnel conversions (landing → form → booking)
app.post('/api/analyze/system', async (req, res) => {
  try {
    const { locationId, funnelId, dateRange = 'last_30_days' } = req.body;
    
    if (!locationId) {
      return res.status(400).json({ error: 'locationId is required' });
    }
    
    const analyzer = new SystemAnalyzer(process.env.GHL_ACCESS_TOKEN);
    const analysis = await analyzer.analyzeFunnel(locationId, funnelId, dateRange);
    
    res.json({
      success: true,
      data: analysis,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('System analysis error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get contact flow analysis
app.post('/api/analyze/system/contacts', async (req, res) => {
  try {
    const { locationId, tags = [], dateRange = 'last_30_days' } = req.body;
    
    const analyzer = new SystemAnalyzer(process.env.GHL_ACCESS_TOKEN);
    const flow = await analyzer.analyzeContactFlow(locationId, tags, dateRange);
    
    res.json({ success: true, data: flow });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// SALES ANALYSIS ENDPOINTS
// ==========================================

// Analyze sales conversion (leads → customers)
app.post('/api/analyze/sales', async (req, res) => {
  try {
    const { locationId, pipelineId, dateRange = 'last_30_days' } = req.body;
    
    const analyzer = new SalesAnalyzer(process.env.GHL_ACCESS_TOKEN);
    const analysis = await analyzer.analyzeConversion(locationId, pipelineId, dateRange);
    
    res.json({
      success: true,
      data: analysis,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Sales analysis error:', error);
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// BOTTLENECK DETECTION
// ==========================================

// Full funnel analysis across all 3 pillars
app.post('/api/analyze/funnel', async (req, res) => {
  try {
    const { 
      metaAccountId, 
      ghlLocationId, 
      pipelineId, 
      funnelId,
      dateRange = 'last_30_days' 
    } = req.body;
    
    if (!metaAccountId || !ghlLocationId) {
      return res.status(400).json({ 
        error: 'metaAccountId and ghlLocationId are required' 
      });
    }
    
    const detector = new BottleneckDetector({
      metaToken: process.env.META_ACCESS_TOKEN,
      ghlToken: process.env.GHL_ACCESS_TOKEN
    });
    
    const analysis = await detector.analyzeFullFunnel({
      metaAccountId,
      ghlLocationId,
      pipelineId,
      funnelId,
      dateRange
    });
    
    res.json({
      success: true,
      data: analysis,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Full funnel analysis error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get recommendations
app.post('/api/analyze/recommendations', async (req, res) => {
  try {
    const { analysisId, bottlenecks } = req.body;
    
    const detector = new BottleneckDetector({
      metaToken: process.env.META_ACCESS_TOKEN,
      ghlToken: process.env.GHL_ACCESS_TOKEN
    });
    
    const recommendations = await detector.generateRecommendations(bottlenecks);
    
    res.json({ success: true, data: recommendations });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ==========================================
// DASHBOARD DATA
// ==========================================

app.get('/api/dashboard/summary/:locationId', async (req, res) => {
  try {
    const { locationId } = req.params;
    const { metaAccountId } = req.query;
    
    // Fetch quick summary data
    const detector = new BottleneckDetector({
      metaToken: process.env.META_ACCESS_TOKEN,
      ghlToken: process.env.GHL_ACCESS_TOKEN
    });
    
    const summary = await detector.getQuickSummary(metaAccountId, locationId);
    
    res.json({ success: true, data: summary });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Error handling
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ 
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════════════════╗
║     FUNNEL BOTTLENECK ANALYZER SERVER                  ║
║     Port: ${PORT}                                      ║
║     Environment: ${process.env.NODE_ENV || 'development'}                      ║
╚════════════════════════════════════════════════════════╝
  `);
});

module.exports = app;
