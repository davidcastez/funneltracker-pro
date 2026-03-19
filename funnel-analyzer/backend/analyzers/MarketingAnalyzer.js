/**
 * Marketing Analyzer - Meta Ads Performance
 */

const axios = require('axios');

class MarketingAnalyzer {
  constructor(token) {
    this.token = token;
    this.baseURL = 'https://graph.facebook.com/v18.0';
  }

  async apiCall(endpoint, params = {}) {
    const url = `${this.baseURL}${endpoint}`;
    const response = await axios.get(url, {
      params: { access_token: this.token, ...params },
      timeout: 30000
    });
    return response.data;
  }

  async analyzeAccount(accountId, dateRange = 'last_30_days') {
    const campaigns = await this.apiCall(`/act_${accountId}/campaigns`, {
      fields: 'id,name,status,objective,daily_budget,bid_strategy',
      limit: 100
    });

    const campaignsWithMetrics = await Promise.all(
      campaigns.data.map(async (c) => {
        try {
          const insights = await this.apiCall(`/${c.id}/insights`, {
            fields: 'impressions,clicks,spend,cpc,cpm,ctr,reach,frequency,purchases,actions,action_values',
            date_preset: dateRange
          });
          return { ...c, insights: insights.data[0] || null };
        } catch (e) {
          return { ...c, insights: null, error: e.message };
        }
      })
    );

    const aggregate = this.calcAggregate(campaignsWithMetrics);
    const bottlenecks = this.findBottlenecks(campaignsWithMetrics);
    
    return {
      summary: { ...aggregate, totalCampaigns: campaignsWithMetrics.length },
      campaigns: campaignsWithMetrics,
      bottlenecks,
      healthScore: this.calcHealthScore(aggregate, bottlenecks),
      recommendations: this.generateRecs(bottlenecks)
    };
  }

  calcAggregate(campaigns) {
    let spend = 0, imp = 0, clicks = 0, purch = 0, rev = 0;
    
    campaigns.forEach(c => {
      if (c.insights) {
        spend += parseFloat(c.insights.spend) || 0;
        imp += parseInt(c.insights.impressions) || 0;
        clicks += parseInt(c.insights.clicks) || 0;
        purch += parseInt(c.insights.actions?.find(a => a.action_type === 'purchase')?.value) || 0;
        rev += parseFloat(c.insights.action_values?.find(a => a.action_type === 'purchase')?.value) || 0;
      }
    });

    return {
      spend: spend.toFixed(2),
      impressions: imp,
      clicks,
      ctr: imp > 0 ? ((clicks / imp) * 100).toFixed(2) : 0,
      cpc: clicks > 0 ? (spend / clicks).toFixed(2) : 0,
      purchases: purch,
      roas: spend > 0 ? (rev / spend).toFixed(2) : 0
    };
  }

  findBottlenecks(campaigns) {
    const b = [];
    
    campaigns.forEach(c => {
      if (!c.insights) return;
      const { spend, ctr, cpc, frequency } = c.insights;
      const sp = parseFloat(spend) || 0;
      
      if (sp > 30 && parseFloat(ctr) < 1.0) {
        b.push({ type: 'CTR_LOW', severity: 'HIGH', campaign: c.name, metric: 'CTR', value: ctr, spend: sp,
          fix: 'Refresh creatives, test new hooks' });
      }
      
      if (parseFloat(cpc) > 2.0) {
        b.push({ type: 'CPC_HIGH', severity: 'MEDIUM', campaign: c.name, metric: 'CPC', value: cpc,
          fix: 'Optimize targeting, use cost cap' });
      }
      
      if (parseFloat(frequency) > 3.0) {
        b.push({ type: 'FREQUENCY_HIGH', severity: 'MEDIUM', campaign: c.name, metric: 'Frequency', value: frequency,
          fix: 'Expand audience, rotate creatives' });
      }
    });
    
    return b;
  }

  calcHealthScore(agg, bottlenecks) {
    let score = 100;
    const critical = bottlenecks.filter(b => b.severity === 'CRITICAL').length;
    const high = bottlenecks.filter(b => b.severity === 'HIGH').length;
    score -= critical * 25;
    score -= high * 10;
    return Math.max(0, score);
  }

  generateRecs(bottlenecks) {
    const recs = [];
    if (bottlenecks.some(b => b.type === 'CTR_LOW')) {
      recs.push({ priority: 'P1', action: 'Refresh ad creatives', impact: 'HIGH' });
    }
    if (bottlenecks.some(b => b.type === 'CPC_HIGH')) {
      recs.push({ priority: 'P2', action: 'Optimize targeting & bidding', impact: 'MEDIUM' });
    }
    return recs;
  }
}

module.exports = MarketingAnalyzer;
