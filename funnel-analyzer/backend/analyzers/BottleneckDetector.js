/**
 * BottleneckDetector - Unified Funnel Analysis
 * Integrates Marketing + System + Sales analysis
 */

const MarketingAnalyzer = require('./MarketingAnalyzer');
const SystemAnalyzer = require('./SystemAnalyzer');
const SalesAnalyzer = require('./SalesAnalyzer');

class BottleneckDetector {
  constructor({ metaToken, ghlToken }) {
    this.marketingAnalyzer = new MarketingAnalyzer(metaToken);
    this.systemAnalyzer = new SystemAnalyzer(ghlToken);
    this.salesAnalyzer = new SalesAnalyzer(ghlToken);
  }

  async analyzeFullFunnel({ metaAccountId, ghlLocationId, pipelineId, funnelId, dateRange = 'last_30_days' }) {
    console.log(`[Detector] Starting full funnel analysis...`);
    
    try {
      // Run all three analyses in parallel
      const [marketing, system, sales] = await Promise.all([
        this.marketingAnalyzer.analyzeAccount(metaAccountId, dateRange),
        this.systemAnalyzer.analyzeFunnel(ghlLocationId, funnelId, dateRange),
        this.salesAnalyzer.analyzeConversion(ghlLocationId, pipelineId, dateRange)
      ]);

      // Cross-reference data to find connection leaks
      const crossBottlenecks = this.analyzeCrossoverBottlenecks(marketing, system, sales);
      
      // Calculate unified health score
      const unifiedHealth = this.calculateUnifiedHealth(marketing, system, sales);

      // Prioritize all bottlenecks
      const prioritizedBottlenecks = this.prioritizeBottlenecks([
        ...(marketing.bottlenecks || []),
        ...(system.bottlenecks || []),
        ...(sales.bottlenecks || []),
        ...crossBottlenecks
      ]);

      // Generate action plan
      const actionPlan = this.generateActionPlan(prioritizedBottlenecks);

      return {
        success: true,
        dateRange,
        accounts: {
          meta: metaAccountId,
          ghl: ghlLocationId
        },
        unifiedHealth: {
          score: unifiedHealth.score,
          grade: unifiedHealth.grade,
          status: unifiedHealth.status
        },
        pillars: {
          marketing: {
            ...marketing.summary,
            healthScore: marketing.healthScore,
            bottlenecks: marketing.bottlenecks.length
          },
          system: {
            ...system.summary,
            healthScore: system.healthScore,
            bottlenecks: system.bottlenecks.length
          },
          sales: {
            ...sales.summary,
            healthScore: sales.healthScore,
            bottlenecks: sales.bottlenecks.length
          }
        },
        bottlenecks: prioritizedBottlenecks,
        actionPlan,
        revenueImpact: this.calculateRevenueImpact(prioritizedBottlenecks, marketing, system, sales),
        roiProjection: this.projectROI(actionPlan, marketing, system, sales)
      };
    } catch (error) {
      console.error('[Detector] Analysis error:', error);
      throw error;
    }
  }

  analyzeCrossoverBottlenecks(marketing, system, sales) {
    const cross = [];

    // Marketing → System disconnect
    const hasTraffic = parseInt(marketing.summary?.clicks) > 0;
    const lowLeads = parseInt(system.summary?.totalLeads) === 0;
    
    if (hasTraffic && lowLeads) {
      cross.push({
        type: 'MARKETING_TO_SYSTEM_GAP',
        severity: 'CRITICAL',
        description: 'Traffic arriving but not converting to leads',
        marketingClicks: marketing.summary.clicks,
        systemLeads: system.summary.totalLeads,
        conversionGap: `${((1 - (system.summary.totalLeads / marketing.summary.clicks)) * 100).toFixed(2)}%`,
        causes: [
          'Landing page broken',
          'Form not submitting',
          'Pixel attribution mismatch',
          'U/TM parameters stripping'
        ],
        fixes: [
          'Verify landing page loads',
          'Test form submission',
          'Check GTM/pixel firing',
          'Review URL parameters'
        ]
      });
    }

    // System → Sales disconnect
    const hasBookings = parseInt(system.summary?.totalBookings) > 0;
    const lowWins = parseInt(sales.summary?.totalDeals) === 0;
    
    if (hasBookings && lowWins) {
      cross.push({
        type: 'SYSTEM_TO_SALES_GAP',
        severity: 'HIGH',
        description: 'Appointments happening but not closing',
        bookings: system.summary.totalBookings,
        closes: sales.summary.totalDeals,
        closeRate: sales.summary.winRate,
        causes: [
          'Sales script ineffective',
          'No authority in sales calls',
          'Pricing too high',
          'No urgency creation',
          'Objection handling weak'
        ],
        fixes: [
          'Record & analyze calls',
          'Script optimization',
          'Payment plan options',
          'Scarcity mechanisms'
        ]
      });
    }

    // Holistic funnel leak
    const roas = parseFloat(marketing.summary?.roas) || 0;
    if (roas < 1.0 && parseFloat(marketing.summary?.spend) > 100) {
      cross.push({
        type: 'FUNNEL_UNPROFITABLE',
        severity: 'CRITICAL',
        description: 'Entire funnel is losing money',
        roas,
        spend: marketing.summary.spend,
        revenue: sales.summary?.revenue,
        fixes: [
          'Pause all campaigns',
          'Fix conversion before spending more',
          'Audit every funnel step'
        ]
      });
    }

    return cross;
  }

  calculateUnifiedHealth(marketing, system, sales) {
    const scores = [
      marketing.healthScore || 0,
      system.healthScore || 0,  
      sales.healthScore || 0
    ];
    
    const avgScore = scores.reduce((a, b) => a + b, 0) / scores.length;
    
    let grade, status;
    if (avgScore >= 80) { grade = 'A'; status = 'Healthy'; }
    else if (avgScore >= 60) { grade = 'B'; status = 'Needs Attention'; }
    else if (avgScore >= 40) { grade = 'C'; status = 'At Risk'; }
    else { grade = 'D'; status = 'Critical'; }
    
    return { score: avgScore.toFixed(1), grade, status };
  }

  prioritizeBottlenecks(bottlenecks) {
    const severityWeight = { CRITICAL: 100, HIGH: 50, MEDIUM: 25, LOW: 10 };
    
    return bottlenecks
      .map(b => ({
        ...b,
        impactScore: (severityWeight[b.severity] || 0) + (b.spend || b.impact || 0)
      }))
      .sort((a, b) => b.impactScore - a.impactScore)
      .slice(0, 10); // Top 10 only
  }

  generateActionPlan(bottlenecks) {
    const actions = [];
    
    // Quick wins (can be done today)
    const quickWins = bottlenecks.filter(b => 
      b.fixes?.some(f => f.includes('Pause') || f.includes('Refresh'))
    );
    
    // Medium term (this week)
    const mediumTerm = bottlenecks.filter(b => 
      b.severity === 'CRITICAL' && !quickWins.includes(b)
    );
    
    // Long term (this month)
    const longTerm = bottlenecks.filter(b => 
      b.severity === 'HIGH' && !mediumTerm.includes(b)
    );

    return {
      quickWins: quickWins.slice(0, 3).map(b => ({
        title: b.type,
        action: b.fixes?.[0] || 'Review and optimize',
        time: '< 2 hours',
        expectedImpact: 'Immediate'
      })),
      thisWeek: mediumTerm.slice(0, 3).map(b => ({
        title: b.type,
        action: b.fixes?.[0],
        time: '2-5 days',
        expectedImpact: 'Medium'
      })),
      thisMonth: longTerm.slice(0, 3).map(b => ({
        title: b.type,
        action: b.fixes?.[0],
        time: '1-4 weeks',
        expectedImpact: 'High'
      }))
    };
  }

  calculateRevenueImpact(bottlenecks, marketing, system, sales) {
    const currentSpend = parseFloat(marketing.summary?.spend) || 0;
    const currentRevenue = parseFloat(sales.summary?.revenue) || 0;
    const currentROAS = currentSpend > 0 ? currentRevenue / currentSpend : 0;
    
    // Estimate potential if bottlene