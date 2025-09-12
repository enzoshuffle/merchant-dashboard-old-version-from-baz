# Softr Iframe Dashboard Integration PRD

## Executive Summary

This PRD outlines the development of a comprehensive iframe dashboard that embeds the complete Merchant Link Dashboard experience into Softr custom code blocks. The solution will enable users to view their full dashboard with loan entity tabs, reward meal tracking, impact metrics, and brand performance data within their Softr applications.

## Problem Statement

Currently, Softr users cannot access their complete merchant dashboard data within their Softr applications. They need to:
1. Navigate to a separate dashboard URL
2. Manually identify their merchant data
3. Switch between different loan entities manually
4. Copy/paste information between systems

This creates friction and reduces the value of having integrated merchant data, especially for companies with multiple loan entities.

## Solution Overview

Create a comprehensive iframe dashboard that:
1. **Identifies the user** via Softr's user context (Company Name)
2. **Maps to all loan entities** for that company using `merchant_links.csv`
3. **Renders the complete dashboard** with loan entity tabs
4. **Provides seamless navigation** between different loan entities
5. **Maintains full functionality** within the iframe context

## Key Insights from Figma Design

### Tab Structure Analysis
The Figma design shows **loan entity-specific tabs**, not general dashboard tabs:
- **"Bunny Jackson's Group Loan"** (active tab)
- **"Junkyard Golf Loan"** (inactive tab)

This indicates that:
1. **Multiple merchants can belong to the same company/group**
2. **Each merchant represents a separate loan entity**
3. **Users need to switch between loan entities** to view different data
4. **The dashboard shows data for the selected loan entity**

### Merchant Structure Pattern
From `merchant_links.csv`, we can see the pattern:
- **Bigger Boat Leisure LTD** (DIZF3) + **Junkyard Golf** (36OET) → **"Bigger Boat Leisure"** Airtable Name
- **DGB Hospitality** (UE0GX) + **The Hightown Inn** (6GJ72) → **"DGB Bars Liverpool Limited"** Airtable Name
- **PKB Bakery** (GN5LC) + **Pot Kettle Black LTD** (N87E1) → **"Pot Kettle Black"** Airtable Name

### Existing GoCardless Implementation
The dashboard already has a fully functional GoCardless integration:
- **Data Source**: `payments_index-export-EX00046M88AHF3.csv`
- **Component**: `GoCardlessPaymentsTable.tsx` with weekly payment tracking
- **Features**: Status badges, transaction lists, reward meals integration
- **Status Mappings**: Submitted, Failed, Paid Out, Confirmed, Cancelled
- **Entity Mapping**: JSON file mapping GoCardless entities to dashboard merchants

This existing implementation will be reused and adapted for the iframe context, making the development much faster and more reliable.

### Existing Chart Components
The dashboard already has a comprehensive set of chart components that can be reused:
- **HalfCircleProgressChart**: For reward meal progress (already used in iframe)
- **SimpleLoanImpactChart**: For loan impact visualization
- **DualBarChart**: For comparison data
- **ComparisonBarChart**: For detailed comparisons
- **StackedBarChart**: For complex data visualization
- **NewCustomerPercentage**: For customer metrics

These components are already responsive and can be easily adapted for the iframe context with minimal styling changes.

## Technical Architecture

### 1. Iframe Endpoint Structure

```
/iframe/dashboard/{merchant-code}
```

**URL Parameters:**
- `merchant-code`: Specific merchant code or "auto" for auto-detection
- **No additional parameters** - Container dimensions auto-detected

### 2. Loan Entity Detection Flow

```
Softr User Context → Company Name → merchant_links.csv → All Loan Entities → Tab Navigation → Data Fetch → Dashboard Render
```

**Step 1: User Context Extraction**
- Extract `Company Name` from Softr user object via postMessage

**Step 2: Loan Entity Mapping**
- Query `merchant_links.csv` for all merchants with matching `Airtable Name`
- Group merchants by their `Airtable Name` (company/group)
- Create tabs for each loan entity within that company

**Step 3: Tab Navigation**
- Display loan entity tabs at the top of the iframe
- Default to first loan entity if no selection
- Allow switching between loan entities within the iframe

**Step 4: Data Resolution**
- Fetch corresponding merchant data for selected loan entity
- Apply data transformations for component rendering
- Handle missing data gracefully

### 3. Dashboard Structure

```
DashboardIframe/
├── IframeTabs (loan entity navigation)
│   ├── Tab 1: "Bunny Jackson's Group Loan" (active)
│   └── Tab 2: "Junkyard Golf Loan" (inactive)
├── Main Content Area
│   ├── Reward Meal Progress (updated format)
│   ├── Debit Payments Tracking
│   ├── Loan Impact Chart (waterfall)
│   └── Brand Performance Data
└── Responsive Container
```

## Implementation Plan

### Phase 1: Minimal Dashboard Iframe (2-3 days)

#### 1.1 Create DashboardIframe Component
- **New file**: `src/pages/iframe/DashboardIframe.tsx`
- **Route**: `/iframe/dashboard/{merchant-code}`
- **Features**:
  - Loan entity tab detection and rendering
  - Responsive container with auto-dimension detection
  - Company name validation via postMessage (reuse existing logic)
  - Error handling for missing data

#### 1.2 Loan Entity Tab System
- **New component**: `src/components/iframe/IframeTabs.tsx`
- **Features**:
  - Dynamic tab generation based on merchant links
  - Active/inactive tab states (first tab default)
  - Tab switching functionality
  - Responsive tab layout
  - Tab names: merchant name + " Loan" (e.g., "Bigger Boat Leisure LTD Loan")

#### 1.3 Merchant Detection Enhancement
- **Update**: `src/services/merchantLookup.ts`
- **New function**: `getAllLoanEntitiesForCompany(companyName: string)`
- **Returns**: Array of loan entities with their merchant codes and display names

### Phase 2: Component Styling & Fixes (1-2 days)

#### 2.1 Fix Reward Meals Component Styling
- **Current Status**: Basic functionality working, needs Figma styling
- **Issues to Fix**:
  - Update layout to match Figma design format
  - Fix progress bar styling and positioning
  - Update typography and spacing
  - Ensure responsive design for iframe context

#### 2.2 Fix Loan Impact Component
- **Current Status**: ROI showing as 0, chart rendering but data issues
- **Issues to Fix**:
  - Fix ROI calculation (currently showing 0%)
  - Debug metric calculation logic
  - Ensure chart data is properly formatted
  - Update styling to match Figma design

#### 2.3 Add GoCardless Component
- **Status**: Component exists but not integrated
- **Tasks**:
  - Integrate `GoCardlessPaymentsTable` into dashboard
  - Make it expandable/collapsible for iframe context
  - Update styling for iframe layout
  - Test with real GoCardless data

#### 2.4 Complete Dashboard Layout
- **Status**: Basic 2-column layout working
- **Tasks**:
  - Add GoCardless component to layout
  - Optimize spacing and responsive design
  - Ensure all components work together
  - Test tab switching with all components

### Phase 3: Integration & Testing (1 day)

#### 3.1 Softr Integration
- **Documentation**: Update usage guide with new iframe URL
- **Examples**: Provide copy-paste HTML for dashboard iframe
- **Testing**: Verify company detection and tab switching

#### 3.2 Error Handling
- **No company match**: Display "No data available for your company"
- **Multiple loan entities**: Show tab navigation with all entities
- **Data errors**: Human-readable error messages
- **Container detection failure**: Graceful degradation

#### 3.3 Performance Optimization
- **Lazy loading**: Load data only for active tab
- **Caching**: Cache merchant lookup results
- **Debouncing**: Prevent rapid tab switching issues

## Technical Requirements

### Frontend Changes

#### New Files to Create (Minimal):
```
src/
├── pages/
│   └── iframe/
│       └── DashboardIframe.tsx          # Main dashboard iframe (new)
├── components/
│   └── iframe/
│       └── IframeTabs.tsx               # Loan entity tab navigation (new)
└── services/
    └── merchantLookup.ts                # Enhanced with loan entity detection (update)
```

#### Existing Files to Rename/Reuse:
```
src/
├── pages/iframe/
│   └── LoanBalanceIframe.tsx            # → IframeLoanBalance.tsx (rename)
├── components/dashboard/
│   ├── GoCardlessPaymentsTable.tsx      # → IframeGoCardlessPayments.tsx (rename)
│   ├── LoanImpactCard.tsx               # → IframeLoanImpact.tsx (rename)
│   └── [existing chart components]      # Reuse as-is
```

#### Existing Files to Modify (Minor):
- `src/pages/iframe/index.tsx` - Add dashboard route
- `src/utils/iframeUtils.ts` - Add dashboard-specific utilities
- `src/types/merchant.ts` - Add loan entity types

### Data Flow

```
1. Softr User → Company Name (from window.logged_in_user)
2. Iframe Request → /iframe/dashboard/auto
3. Loan Entity Detection → All merchants for company
4. Tab Generation → Dynamic tabs for each loan entity
5. Data Fetch → Selected loan entity data
6. Dashboard Render → Complete dashboard with tabs
```

## User Experience

### Softr Integration

#### Copy-Paste HTML Example:
```html
<!-- Company Name Detection Script -->
<script>
// This runs in Softr context and can access window.logged_in_user
function sendCompanyNameToIframe() {
    if (window.logged_in_user) {
        const companyName = window.logged_in_user['Company Name'];
        console.log('🔍 [SOFTR] Company name found:', companyName);
        
        // Find the iframe and send the company name
        const iframe = document.querySelector('iframe[src*="merchant-link-dashboard-view-09e7ed.vercel.app"]');
        if (iframe && companyName) {
            iframe.contentWindow.postMessage({
                type: 'COMPANY_NAME',
                companyName: companyName
            }, 'https://merchant-link-dashboard-view-09e7ed.vercel.app'); // Target iframe origin
            console.log('🔍 [SOFTR] Company name sent to iframe:', companyName);
        }
    }
}

// Send when page loads
window.addEventListener('DOMContentLoaded', sendCompanyNameToIframe);
// Also send after a delay in case user object loads later
setTimeout(sendCompanyNameToIframe, 1000);
</script>

<!-- Complete Dashboard Iframe -->
<div style="width: 100%; height: 800px; border: 1px solid #e0e0e0; border-radius: 8px; overflow: hidden;">
  <iframe 
    src="https://merchant-link-dashboard-view-09e7ed.vercel.app/iframe/dashboard/auto"
    style="width: 100%; height: 100%; border: none;"
    title="Merchant Dashboard"
    allow="fullscreen">
  </iframe>
</div>
```

#### Customization Options:
- **Dimensions**: Auto-detected from container (responsive)
- **Loan Entity**: Automatically detected based on company
- **Tab Navigation**: Built into the iframe
- **Real-time Updates**: Automatic data refresh

### Responsive Design

#### Container Adaptation:
- **Auto-detection**: ResizeObserver for container dimensions
- **Minimum size**: 800x600px fallback
- **Breakpoint adaptation**: Responsive to Softr's layout
- **Tab layout**: Horizontal tabs that adapt to width

#### Mobile Considerations:
- **Touch-friendly**: Tab switching works on mobile
- **Readable text**: Optimized for small screens
- **Chart rendering**: Responsive charts

## Success Metrics

### Technical Metrics:
- **Load Time**: < 3 seconds for complete dashboard
- **Tab Switching**: < 1 second for data updates
- **Uptime**: 99.9% availability
- **Performance**: Lighthouse score > 90

### User Metrics:
- **Adoption**: Number of Softr users implementing dashboard iframe
- **Engagement**: Time spent viewing dashboard data
- **Tab Usage**: Frequency of switching between loan entities
- **Satisfaction**: User feedback on integration ease

## Risk Assessment

### Technical Risks:
1. **Multiple Loan Entities**: Complex tab management
   - *Mitigation*: Clear tab state management and data isolation
   
2. **Performance Impact**: Large iframe content with multiple components
   - *Mitigation*: Lazy loading and component optimization
   
3. **Data Synchronization**: Stale merchant data across tabs
   - *Mitigation*: Real-time data updates and caching

### Business Risks:
1. **User Confusion**: Multiple loan entities may confuse users
   - *Mitigation*: Clear tab labeling and help text
   
2. **Support Burden**: Complex integration with multiple entities
   - *Mitigation*: Comprehensive documentation and troubleshooting

## Future Enhancements

### Phase 4: Advanced Features (Weeks 4-6)
- **JWT Authentication**: Enhanced security for company validation
- **Interactive Elements**: Clickable charts with drill-down
- **Custom Branding**: Merchant-specific theming
- **Data Export**: Download functionality within iframes

### Phase 5: Analytics & Insights (Weeks 7-8)
- **Usage Analytics**: Track iframe performance and tab usage
- **A/B Testing**: Optimize dashboard layouts
- **User Feedback**: In-app feedback collection

## Current Status Summary

**✅ COMPLETED (Phase 1):**
- Core dashboard iframe with tab navigation
- Loan entity detection and tab switching
- Merchant lookup service enhancement
- PostMessage integration for company detection
- Dev mode for testing without Softr context
- Basic 2-column dashboard layout
- Data loading and error handling

**🔄 IN PROGRESS (Phase 2):**
- ✅ Reward meals component styling (matched Figma design exactly with Onest font)
- ✅ Pre-approved loan component (added with "Pre-approved" label, amount display, and "Learn more" link)
- ✅ Loan impact component redesign (created new ShuffleImpactChart matching Figma design with green/pink bars)
- GoCardless component integration
- Complete dashboard layout optimization

**❌ PENDING:**
- Figma design compliance for all components
- GoCardless component integration and styling
- Comprehensive testing and documentation
- Real-time data updates via polling
- Advanced error handling and retry logic
- JWT authentication layer

## Implementation Timeline

| Day | Phase | Deliverables | Status |
|-----|-------|--------------|---------|
| 1 | Core Dashboard | DashboardIframe, IframeTabs, merchant detection | ✅ **COMPLETED** |
| 2 | Component Styling | Update reward meals to match Figma, fix impact component | 🔄 **IN PROGRESS** |
| 3 | Component Integration | Add GoCardless component, complete dashboard layout | ❌ **PENDING** |
| 4-6 | Advanced Features | JWT auth, interactivity, branding | ❌ **PENDING** |
| 7-8 | Analytics & Insights | Usage tracking, optimization, feedback | ❌ **PENDING** |

## Conclusion

This streamlined iframe dashboard integration will significantly enhance the value proposition of the Merchant Link Dashboard by providing the complete dashboard experience within Softr applications. The loan entity tab system ensures users can easily navigate between different loan entities while maintaining the full context of their merchant data.

**Key Advantages of This Approach:**
- **Fast Implementation**: 2-3 days instead of 2-3 weeks
- **Low Risk**: Reuses proven, tested components
- **Backward Compatible**: Existing iframes continue working
- **Minimal Code Changes**: Only 2 new files + 1 updated service
- **Leverages Existing Data**: GoCardless integration already working
- **Reuses Chart Components**: All visualization components available

The solution leverages existing infrastructure, data sources, and components while providing a seamless user experience that matches the Figma design exactly. Success will be measured through technical performance metrics, user adoption rates, and engagement with the tabbed navigation system.
