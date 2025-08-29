# Softr Iframe Integration PRD

## Executive Summary

This PRD outlines the development of iframe functionality to embed specific dashboard components from the Merchant Link Dashboard into Softr custom code blocks. The solution will enable users to display targeted merchant data (charts, metrics, tables) within their Softr applications by matching the user's company name with merchant data.

## Problem Statement

Currently, Softr users cannot access their merchant dashboard data within their Softr applications. They need to:
1. Navigate to a separate dashboard URL
2. Manually identify their merchant data
3. Copy/paste information between systems

This creates friction and reduces the value of having integrated merchant data.

## Solution Overview

Create a lightweight iframe system that:
1. **Identifies the user** via Softr's user context (Company Name)
2. **Maps to merchant data** using the existing `merchant_links.csv` mapping
3. **Renders specific components** as standalone, embeddable views
4. **Provides copy-paste HTML** for easy Softr integration

## Technical Architecture

### 1. Iframe Endpoint Structure

```
/iframe/{component-type}/{merchant-code}
```

**Component Types:**
- `loan-balance` - Loan balance and remaining amounts (Phase 1)
- `loan-impact` - Loan impact chart and ROI metrics (Phase 2)
- `monthly-stats` - Monthly impact statistics (Phase 2)
- `overall-stats` - Overall impact statistics (Phase 2)
- `tenzo-overview` - Tenzo POS integration overview (Phase 3)
- `gocardless-payments` - GoCardless payment data (Phase 3)

**No URL Parameters**: Container dimensions are auto-detected for responsive behavior.

### 2. Merchant Identification Flow

```
Softr User Context → Company Name → merchant_links.csv → Merchant Code → Data Fetch → Component Render
```

**Step 1: User Context Extraction**
- Extract `Company Name` from Softr user object

**Step 2: Merchant Mapping**
- Query `merchant_links.csv` for matching `Airtable Name`
- Use `Link ID` as the merchant identifier

**Step 3: Data Resolution**
- Fetch corresponding merchant data from CSV files
- Apply data transformations for component rendering
- Handle missing data gracefully

### 3. Component Isolation

Each iframe component will be:
- **Self-contained**: No external dependencies beyond core data
- **Responsive**: Adapt to container dimensions
- **Themed**: Support light/dark/auto themes
- **Accessible**: Proper ARIA labels and keyboard navigation

## Implementation Plan

### Phase 1: Core Infrastructure ✅ COMPLETED

#### 1.1 Create Iframe Router ✅ COMPLETED
- ✅ New route structure in `src/pages/iframe/`
- ✅ URL parameter parsing and validation
- ✅ Basic routing for `/iframe/loan-balance/{merchant-code}`

#### 1.2 Merchant Lookup Service ✅ COMPLETED
```typescript
interface MerchantLookupRequest {
  companyName: string;
  email: string;
}

interface MerchantLookupResult {
  merchantCode: string;
  linkId: string;
  airtableName: string;
  success: boolean;
  error?: string;
}
```
- ✅ Service created in `src/services/merchantLookup.ts`
- ✅ Company name to merchant mapping via `merchant_links.csv`

#### 1.3 Base Iframe Layout Component ✅ COMPLETED
- ✅ Responsive container with auto-dimension detection using ResizeObserver
- ✅ Loading states and error boundaries
- ✅ Company name validation via postMessage from Softr

#### 1.4 Multiple Merchant Handling ✅ COMPLETED
- ✅ Detect when multiple merchants map to same company name
- ✅ Display selection pill with merchant options
- ✅ Reusable component for merchant selection
- ✅ Default to first merchant if no selection made

### Phase 2: Component Extraction (IN PROGRESS)

#### 2.1 Loan Balance Iframe ✅ COMPLETED
- ✅ Replicated `LoanRemainingCard` as `LoanBalanceIframe`
- ✅ Includes loan amounts and remaining balances
- ✅ Successfully tested and working in Softr context
- ✅ PostMessage communication working for company name detection

#### 2.2 Additional Components (PENDING)
- ❌ Loan Impact Iframe (replicating `LoanImpactCard`)
- ❌ Monthly Stats Iframe (replicating monthly statistics)
- ❌ Overall Stats Iframe (replicating overall statistics)

### Phase 3: Softr Integration (PENDING)

#### 3.1 Documentation & Examples (PENDING)
- ❌ README with copy-paste HTML examples for each component
- ❌ Softr integration guide
- ❌ Error handling and troubleshooting
- ❌ Component customization options

#### 3.2 Real-time Updates Configuration (PENDING)
- ✅ **Initial load**: Immediate data fetch
- ❌ **Subsequent updates**: Configurable polling intervals per component
- ❌ **Loan Balance**: 1 minute intervals
- ❌ **Impact Metrics**: 2 minute intervals  
- ❌ **Statistics**: 5 minute intervals
- ❌ **Component-level control**: Each iframe can configure its own update frequency

#### 3.3 Error Handling Strategy (PARTIALLY COMPLETED)
- ✅ **No company match**: Display "No data available for your company" message
- ✅ **Multiple merchants**: Show selection pill with merchant options
- ✅ **Data errors**: Human-readable error messages with troubleshooting hints
- ✅ **Container detection failure**: Graceful degradation with clear error state
- ❌ **Network issues**: Retry logic with exponential backoff

## Security Approach

### Authentication & Authorization Strategy

**Phase 1: Company Name Validation ✅ COMPLETED**
- ✅ Extract company name from Softr's `window.logged_in_user.Company Name` via postMessage
- ✅ Validate against `merchant_links.csv` for exact matches
- ✅ Fail early with clear error messages if no match found
- ✅ No sensitive data exposure in URLs
- ✅ Cross-origin communication working via postMessage API

**Phase 2: JWT Authentication (PENDING - Future Enhancement)**
- ❌ JWT contains company context and permissions
- ❌ Validates that iframe is running in legitimate Softr context
- ❌ Prevents unauthorized access to merchant data
- ❌ Company name still used for data lookup (JWT is guardrail, not data source)

### Security Benefits of This Approach:
1. **Path-based routing** (`/iframe/loan-balance/{merchant-code}`) - more secure than query parameters
2. **Company name validation** - ensures data access is legitimate
3. **Domain allowlisting** - restricts iframe access to Softr domains only
4. **Fail early strategy** - prevents data leakage through graceful degradation

## Technical Requirements

### Frontend Changes

#### New Files to Create:
```
src/
├── pages/
│   └── iframe/
│       ├── LoanBalanceIframe.tsx     # Loan balance component (Phase 1)
│       ├── LoanImpactIframe.tsx      # Loan impact component (Phase 2)
│       ├── MonthlyStatsIframe.tsx    # Monthly statistics (Phase 2)
│       ├── OverallStatsIframe.tsx    # Overall statistics (Phase 2)
│       └── index.tsx                 # Iframe router
├── services/
│   └── merchantLookup.ts             # Merchant lookup service
├── components/
│   └── iframe/
│       └── MerchantSelector.tsx      # Reusable merchant selection component
└── utils/
    └── iframeUtils.ts                # Iframe utilities (dimension detection, etc.)
```

#### Existing Files to Modify:
- `src/utils/csvDataService.ts` - Add merchant lookup by company name
- `src/types/merchant.ts` - Add iframe-specific types
- `src/components/dashboard/` - Replicate existing card components as iframe versions

### Backend Considerations

#### Vercel Deployment:
- No additional backend required
- Static file serving handles iframe routes
- CORS configuration for Softr domains

#### Security:
- Input validation for path parameters
- Rate limiting for iframe requests
- XSS protection for dynamic content
- Domain allowlisting for Softr origins
- Company name validation (fail early if no match)

### Data Flow

```
1. Softr User → Company Name (from window.logged_in_user)
2. Iframe Request → /iframe/loan-balance/{merchant-code}
3. Merchant Lookup → CSV data resolution via company name
4. Component Render → Isolated component with auto-sizing
5. Response → Embedded in Softr with real-time updates via polling
```

## User Experience

### Softr Integration

#### Copy-Paste HTML Example:
```html
<!-- Loan Balance Chart -->
<div style="width: 100%; height: 400px; border: 1px solid #e0e0e0; border-radius: 8px; overflow: hidden;">
  <iframe 
    src="https://your-dashboard.vercel.app/iframe/loan-balance/auto"
    style="width: 100%; height: 100%; border: none;"
    title="Merchant Loan Balance"
    allow="fullscreen">
  </iframe>
</div>
```

#### Customization Options:
- **Dimensions**: Auto-detected from container (responsive)
- **Component**: Choose specific data view (balance, impact, stats, etc.)
- **Real-time Updates**: Automatic data refresh via polling

### Responsive Design

#### Mobile Considerations:
- Touch-friendly interactions
- Readable text at small sizes
- Optimized chart rendering

#### Container Adaptation:
- **Auto-detection**: ResizeObserver for container dimensions
- **Failure handling**: Graceful degradation with clear error message if detection fails
- **Minimum size**: 200x200px fallback if detection fails
- **Breakpoint adaptation**: Responsive to Softr's responsive design
- **Aspect ratios**: Maintain chart proportions across container sizes
- **Layout changes**: Adapt to Softr's dynamic layout adjustments

## Success Metrics

### Technical Metrics:
- **Load Time**: < 2 seconds for iframe content
- **Uptime**: 99.9% availability
- **Performance**: Lighthouse score > 90
- **Real-time Updates**: < 30 second polling intervals

### User Metrics:
- **Adoption**: Number of Softr users implementing iframes
- **Engagement**: Time spent viewing embedded data
- **Satisfaction**: User feedback on integration ease

## Risk Assessment

### Technical Risks:
1. **CORS Issues**: Softr domain restrictions
   - *Mitigation*: Configure allowed origins in Vercel
   
2. **Performance Impact**: Large iframe content
   - *Mitigation*: Lazy loading and code splitting
   
3. **Data Synchronization**: Stale merchant data
   - *Mitigation*: Real-time data updates and caching

### Business Risks:
1. **User Adoption**: Low usage of iframe feature
   - *Mitigation*: Comprehensive documentation and examples
   
2. **Support Burden**: Complex integration issues
   - *Mitigation*: Self-service troubleshooting guides

## Future Enhancements

### Phase 4: Advanced Features (Weeks 4-6)
- **JWT Authentication**: Enhanced security layer for company validation
- **Interactive Elements**: Clickable charts with drill-down
- **Custom Branding**: Merchant-specific theming
- **Data Export**: Download functionality within iframes

### Phase 5: Analytics & Insights (Weeks 7-8)
- **Usage Analytics**: Track iframe performance and usage
- **A/B Testing**: Optimize component layouts
- **User Feedback**: In-app feedback collection

## Implementation Timeline

| Week | Phase | Deliverables | Status |
|------|-------|--------------|---------|
| 1 | Core Infrastructure | Iframe router, merchant lookup service, loan balance iframe | ✅ **COMPLETED** |
| 2 | Component Extraction | Loan impact, monthly stats, overall stats iframes | 🔄 **IN PROGRESS** (1/4 done) |
| 3 | Softr Integration | README documentation, testing, error handling | ❌ **PENDING** |
| 4-6 | Advanced Features | JWT authentication, interactivity, branding | ❌ **PENDING** |
| 7-8 | Analytics & Insights | Usage tracking, optimization, feedback | ❌ **PENDING** |

## Current Status Summary

**✅ COMPLETED (Phase 1):**
- Core iframe infrastructure and routing
- Merchant lookup service with CSV integration
- Loan balance iframe component (proof of concept)
- Cross-origin communication via postMessage
- Responsive container with auto-dimension detection
- Multiple merchant handling with selection UI
- Basic error handling and loading states

**🔄 IN PROGRESS (Phase 2):**
- Additional iframe components (loan impact, monthly stats, overall stats)

**❌ PENDING:**
- Comprehensive documentation and examples
- Real-time data updates via polling
- Advanced error handling and retry logic
- JWT authentication layer
- Additional chart types and components

## Conclusion

This iframe integration will significantly enhance the value proposition of the Merchant Link Dashboard by making merchant data accessible within Softr applications. The phased approach ensures quality delivery while maintaining system stability.

The solution leverages existing infrastructure and data sources, minimizing development complexity while maximizing user benefit. Success will be measured through technical performance metrics and user adoption rates.
