/**
 * Sales Analyzer - Pipeline Conversion Analysis
 */

const axios = require('axios');

class SalesAnalyzer {
  constructor(token) {
    this.token = token;
    this.baseURL = 'https://rest.gohighlevel.com/v1';
  }

  async apiCall(endpoint) {
    const response = await axios.get(`${this.baseURL}${endpoint}`, {
      headers: { Authorization: `Bearer ${this.token}` },
      timeout: 30000
    });
    return response.data;
  }

  async analyzeConversion(locationId, pipelineId, dateRange = 'last_30_days') {
    const pipeline = await this.getPipelineData(locationId, pipelineId);
    const opportunities = await this.getOpportunities(locationId, pipelineId, dateRange);
    const contacts = await this.getContactsWithPurchases(locationId, dateRange);

    const stages = this.calculateStageMetrics(pipeline.stages, opportunities);
    const bottlenecks = this.identifySalesBottlenecks(stages, opportunities);

    return {
      summary: {
        totalLeads: opportunities.length,
        totalDeals: opportunities.filter(o => o.status === 'won').length,
        winRate: this.calcWinRate(opportunities),
        avgDealValue: this.calcAvgDealValue(opportunities),
        pipelineVelocity: this.calcVelocity(stages),
        revenue: this.calcTotalRevenue(opportunities)
      },
      stages,
      bottlenecks,
      recommendations: this.generateSalesRecs(bottlenecks),
      healthScore: this.calcSalesHealth(stages, bottlenecks)
    };
  }

  async getPipelineData(locationId, pipelineId) {
    const response = await this.apiCall(`/pipelines/${pipelineId}`);
    return response.pipeline;
  }

  async getOpportunities(locationId, pipelineId, dateRange) {
    const response = await this.apiCall(`/opportunities/?location_id=${locationId}&pipeline_id=${pipelineId}`);
    return response.opportunities || [];
  }

  async getContactsWithPurchases(locationId, dateRange) {
    const response = await this.apiCall(`/contacts/?locationId=${locationId}`);
    return response.contacts || [];
  }

  calculateStageMetrics(stages, opportunities) {
    return stages.map((stage, index) => {
      const stageOps = opportunities.filter(o => o.pipelineStageId === stage.id);
      const prevStageOps = index > 0 
        ? opportunities.filter(o => o.pipelineStageId === stages[index - 1].id)
        : opportunities;
      
      const conversion = prevStageOps.length > 0 
        ? ((stageOps.length / prevStageOps.length) * 100).toFixed(2)
        : 100;

      return {
        name: stage.name,
        position: stage.position,
        count: stageOps.length,
        value: stageOps.reduce((sum, o) => sum + (o.monetaryValue || 0), 0),
        conversion: `${conversion}%`,
        dropoff: (100 - conversion).toFixed(2)
      };
    });
  }

  identifySalesBottlenecks(stages, opportunities) {
    const bottlenecks = [];
    
    stages.forEach((stage, index) => {
      if (index === 0) return;
      
      const conversion = parseFloat(stage.conversion);
      
      if (conversion < 50) {
        bottlenecks.push({
          stage: stage.name,
          type: 'STAGE_CONVERSION_LOW',
          severity: conversion < 30 ? 'CRITICAL' : 'HIGH',
          metric: 'Stage Conversion',
          value: `${conversion}%`,
          benchmark: '>60%',
          description: `Only ${conversion}% progressing from ${stages[index-1].name} to ${stage.name}`,
          leak: opportunities.filter(o => o.pipelineStageId === stages[index-1].id && 
            !opportunities.some(op => op.contactId === o.contactId && op.pipelineStageId === stage.id)).length,
          causes: [
            'No follow-up sequence',
            'Sales team not calling',
            'Poor objection handling',
            'Scheduling friction',
            'Competitor better offer'
          ],
          fixes: [
            'Implement 5-touch sequence',
            'A/B test scripts',
            'Add urgency mechanisms',
            'Payment plans'
          ]
        });
      }
    });

    return bottlenecks;
  }

  calcWinRate(opportunities) {
    const won = opportunities.filter(o => o.status === 'won').length;
    return opportunities.length > 0 ? ((won / opportunities.length) * 100).toFixed(2) : 0;
  }

  calcAvgDealValue(opportunities) {
    const won = opportunities.filter(o => o.status === 'won');
    return won.length > 0 ? (won.reduce((sum, o) => sum + (o.monetaryValue || 0), 0) / won.length).toFixed(2) : 0;
  }

  calcTotalRevenue(opportunities) {
    return opportunities
      .filter(o => o.status === 'won')
      .reduce((sum, o) => sum + (o.monetaryValue || 0), 0);
  }

  calcVelocity(stages) {
    return stages.reduce((days, stage) => days + 2, 0);
  }

  generateSalesRecs(bottlenecks) {
    const recs = [];
    
    bottlenecks.forEach(b => {
      if (b.stage === 'Booked Call') {
        recs.push({
          priority: 'P1',
          action: 'Add no-show sequence',
          impact: 'HIGH',
          steps: ['SMS 2h before', 'Call 15min before', 'Reschedule link']
        });
      }
    });
    
    return recs;
  }

  calcSalesHealth(stages, bottlenecks) {
    let score = 100;
    const critical = bottlenecks.filter(b => b.severity === 'CRITICAL').length;
    score -= critical * 25;
    return Math.max(0, score);
  }
}

module.exports = SalesAnalyzer;
