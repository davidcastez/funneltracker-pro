/**
 * System Analyzer - GoHighLevel Funnel Analysis
 * Tracks: Landing Page → Form → Appointment/Registration flow
 */

const axios = require('axios');

class SystemAnalyzer {
  constructor(token) {
    this.token = token;
    this.baseURL = 'https://rest.gohighlevel.com/v1';
  }

  async apiCall(endpoint) {
    const url = `${this.baseURL}${endpoint}`;
    const response = await axios.get(url, {
      headers: { Authorization: `Bearer ${this.token}` },
      timeout: 30000
    });
    return response.data;
  }

  async analyzeFunnel(locationId, funnelId, dateRange = 'last_30_days') {
    // Get contacts with lead source data
    const contacts = await this.getContactsByDateRange(locationId, dateRange);
    
    // Get funnels
    const funnels = funnelId 
      ? await this.getFunnelDetails(locationId, funnelId)
      : await this.getAllFunnels(locationId);

    // Get forms/pipelines
    const forms = await this.getForms(locationId);
    const calendars = await this.getCalendars(locationId);

    // Calculate conversion funnel
    const funnel = this.calculateFunnelMetrics(contacts, forms, calendars);
    
    // Identify system bottlenecks
    const bottlenecks = this.identifySystemBottlenecks(funnel);

    return {
      summary: {
        totalVisitors: funnel.visitors,
        totalLeads: funnel.leads,
        totalBookings: funnel.bookings,
        totalQualified: funnel.qualified,
        conversions: {
          visitorToLead: funnel.visitorToLead,
          leadToBooking: funnel.leadToBooking,
          bookingToShow: funnel.bookingToShow,
          overall: funnel.overall
        }
      },
      funnel,
      bottlenecks,
      recommendations: this.generateSystemRecommendations(bottlenecks),
      healthScore: this.calcSystemHealth(funnel)
    };
  }

  async getContactsByDateRange(locationId, dateRange) {
    // Get contacts from last X days
    const endDate = new Date();
    const startDate = new Date();
    
    const daysMap = {
      'last_7_days': 7,
      'last_14_days': 14,
      'last_30_days': 30
    };
    
    startDate.setDate(endDate.getDate() - (daysMap[dateRange] || 30));
    
    const response = await this.apiCall(
      `/contacts/?locationId=${locationId}&limit=500&startAfter=${startDate.toISOString()}`
    );
    
    return response.contacts || [];
  }

  async getForms(locationId) {
    try {
      const response = await this.apiCall(`/forms/?locationId=${locationId}`);
      return response.forms || [];
    } catch (e) {
      return [];
    }
  }

  async getCalendars(locationId) {
    try {
      const response = await this.apiCall(`/calendars/?locationId=${locationId}`);
      return response.calendars || [];
    } catch (e) {
      return [];
    }
  }

  calculateFunnelMetrics(contacts, forms, calendars) {
    const totalContacts = contacts.length;
    
    // Categorize contacts by stage
    const withEmail = contacts.filter(c => c.email);
    const withPhone = contacts.filter(c => c.phone);
    const hasAppointment = contacts.filter(c => c.appointments && c.appointments.length > 0);
    const hasTags = contacts.filter(c => c.tags && c.tags.length > 0);
    
    // Estimate visitors (typically 10-20x leads, use 15x for estimation)
    const estimatedVisitors = totalContacts * 15;
    
    // Calculate conversion rates
    const visitorToLead = ((totalContacts / estimatedVisitors) * 100).toFixed(2);
    const leadToBooking = ((hasAppointment.length / totalContacts) * 100).toFixed(2);
    const overall = ((hasAppointment.length / estimatedVisitors) * 100).toFixed(2);

    return {
      visitors: estimatedVisitors,
      leads: totalContacts,
      leadsWithEmail: withEmail.length,
      leadsWithPhone: withPhone.length,
      bookings: hasAppointment.length,
      qualified: hasTags.length,
      visitorToLead,
      leadToBooking,
      bookingToShow: 'N/A', // Would need completed appointments
      overall,
      dropoff: {
        visitorToLead: (100 - visitorToLead).toFixed(2),
        leadToBooking: (100 - leadToBooking).toFixed(2)
      }
    };
  }

  identifySystemBottlenecks(funnel) {
    const bottlenecks = [];
    
    const vtl = parseFloat(funnel.visitorToLead);
    const ltb = parseFloat(funnel.leadToBooking);
    
    // Visitor to Lead bottlenecks
    if (vtl < 20) {
      bottlenecks.push({
        stage: 'LANDING_TO_LEAD',
        type: 'LOW_FORM_CONVERSION',
        severity: vtl < 10 ? 'CRITICAL' : 'HIGH',
        metric: 'Visitor→Lead',
        value: `${vtl}%`,
        benchmark: '25-40%',
        description: 'Landing page not converting visitors to leads',
        causes: [
          'Weak CTA',
          'Form too long',
          'No compelling lead magnet',
          'Page load speed slow',
          'Mobile experience poor'
        ],
        fixes: [
          'Add countdown urgency',
          'Reduce form fields',
          'Improve headline clarity',
          'Add social proof',
          'Speed optimization'
        ]
      });
    }
    
    // Lead to Booking bottlenecks
    if (ltb < 10) {
      bottlenecks.push({
        stage: 'LEAD_TO_BOOKING',
        type: 'LOW_APPOINTMENT_RATE',
        severity: ltb < 5 ? 'CRITICAL' : 'HIGH',
        metric: 'Lead→Booking',
        value: `${ltb}%`,
        benchmark: '15-25%',
        description: 'Leads not scheduling appointments',
        causes: [
          'Calendar not prominent',
          'No nurturing sequence',
          'Booking friction too high',
          'Limited time slots',
          'No reminder system'
        ],
        fixes: [
          'Add direct calendar link',
          'SMS follow-up sequence',
          'Reduce booking steps',
          'Calendar automations',
          'Retargeting qualified leads'
        ]
      });
    }
    
    return bottlenecks;
  }

  generateSystemRecommendations(bottlenecks) {
    const recs = [];
    
    const hasLandingIssue = bottlenecks.some(b => b.stage === 'LANDING_TO_LEAD');
    const hasBookingIssue = bottlenecks.some(b => b.stage === 'LEAD_TO_BOOKING');
    
    if (hasLandingIssue) {
      recs.push({
        priority: 'P1',
        area: 'LANDING_PAGE',
        title: 'Optimize Landing Page',
        actions: [
          'A/B test headline',
          'Reduce form from 5 fields to 3',
          'Add video VSL',
          'Insert trust badges'
        ],
        expectedImpact: '+50% conversion rate'
      });
    }
    
    if (hasBookingIssue) {
      recs.push({
        priority: 'P1',
        area: 'BOOKING_FLOW',
        title: 'Fix Booking Friction',
        actions: [
          'Add calendar to thank-you page',
          'SMS sequence: 0min, 15min, 24h',
          'Create calendar booking workflow'
        ],
        expectedImpact: '+100% appointment rate'
      });
    }
    
    return recs;
  }

  calcSystemHealth(funnel) {
    let score = 100;
    const vtl = parseFloat(funnel.visitorToLead);
    const ltb = parseFloat(funnel.leadToBooking);
    
    if (vtl < 20) score -= 30;
    if (vtl < 10) score -= 20;
    if (ltb < 10) score -= 30;
    if (ltb < 5) score -= 20;
    
    return Math.max(0, score);
  }
}

module.exports = SystemAnalyzer;
