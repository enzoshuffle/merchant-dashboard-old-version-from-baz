## Tenzo Capability Map

This document summarizes key endpoints, their query parameters, and primary response fields.

### Sales by Day

- Path: `/public/v1/sales/day/`
- OperationId: listSalesByDays

| Param | In | Type | Description |
|---|---|---|---|
| page | query | integer | A page number within the paginated result set. |
| page_size | query | integer | Number of results to return per page. |
| date | query | string <date> | Specific date to get data for in form `YYYY-MM-DD` |
| date_from | query | string <date> | Get data from this date (inclusive); use `YYYY-MM-DD` format |
| date_to | query | string <date> | Get data up to this date (inclusive); use `YYYY-MM-DD` format |
| location_id | query | string | Filter data to specific location. It is an integer ID e.g. `location_id=1` This parameter can be added multiple times to select more than one type. |
| area_id | query | string | Filter data to specific area. It is an integer ID e.g. `area_id=1` This parameter can be added multiple times to select more than one type. |
| last_modified | query | string <datetime> | Get data modified after this datetime (inclusive); use ISO 8601 format. e.g. `1998-02-14T00:00:00.000000Z` |
| ordering | query | string | Which field(s) to use when ordering the results. Use `-<field>` to order items descending (default is ascending). Hierarchical sorting can be achieved by comma-separating field names e.g. `ordering=location_id,-date_of_business` |
| include_deleted | query | bool | Include data that has been deleted. It is a boolean, e.g. `true`. |

Response fields (top-level or per-row):

- location_id
- id
- date_of_business
- paid_sales_with_tax
- paid_sales_no_tax
- promos_with_tax
- promos_no_tax
- comps_with_tax
- comps_no_tax
- included_service_charge_with_tax
- included_service_charge_no_tax
- last_modified
- number_transactions
- guest_count
- deleted_at

### Sales: Time of Day

- Path: `/public/v1/sales/time_of_day/`
- OperationId: listSalesByTimeOfDays

| Param | In | Type | Description |
|---|---|---|---|
| page | query | integer | A page number within the paginated result set. |
| page_size | query | integer | Number of results to return per page. |
| date | query | string <date> | Specific date to get data for in form `YYYY-MM-DD` |
| date_from | query | string <date> | Get data from this date (inclusive); use `YYYY-MM-DD` format |
| date_to | query | string <date> | Get data up to this date (inclusive); use `YYYY-MM-DD` format |
| location_id | query | string | Filter data to specific location. It is an integer ID e.g. `location_id=1` This parameter can be added multiple times to select more than one type. |
| area_id | query | string | Filter data to specific area. It is an integer ID e.g. `area_id=1` This parameter can be added multiple times to select more than one type. |
| last_modified | query | string <datetime> | Get data modified after this datetime (inclusive); use ISO 8601 format. e.g. `1998-02-14T00:00:00.000000Z` |
| include_deleted | query | bool | Include data that has been deleted. It is a boolean, e.g. `true`. |

Response fields (top-level or per-row):

- location_id
- fifteen_minute_period
- id
- date_of_business
- paid_sales_with_tax
- paid_sales_no_tax
- promos_with_tax
- promos_no_tax
- comps_with_tax
- comps_no_tax
- included_service_charge_with_tax
- included_service_charge_no_tax
- last_modified
- number_transactions
- guest_count
- deleted_at

### Sales: Tickets

- Path: `/public/v1/sales/tickets/`
- OperationId: listPOSTickets

| Param | In | Type | Description |
|---|---|---|---|
| page | query | integer | A page number within the paginated result set. |
| page_size | query | integer | Number of results to return per page. |
| date | query | string <date> | Specific date to get data for in form `YYYY-MM-DD` |
| date_from | query | string <date> | Get data from this date (inclusive); use `YYYY-MM-DD` format |
| date_to | query | string <date> | Get data up to this date (inclusive); use `YYYY-MM-DD` format |
| location_id | query | string | Filter data to specific location. It is an integer ID e.g. `location_id=1` This parameter can be added multiple times to select more than one type. |
| area_id | query | string | Filter data to specific area. It is an integer ID e.g. `area_id=1` This parameter can be added multiple times to select more than one type. |
| last_modified | query | string <datetime> | Get data modified after this datetime (inclusive); use ISO 8601 format. e.g. `1998-02-14T00:00:00.000000Z` |
| include_deleted | query | bool | Include data that has been deleted. It is a boolean, e.g. `true`. |

Response fields (top-level or per-row):

- location_id
- pos_id
- items
- discounts
- service_charges
- payments
- was_abandoned
- open
- opened_at
- closed_at
- printed_at
- delivered_at
- ready_at
- tips
- revenue_center_id
- order_type_id
- employee_id
- guest_count
- date_added
- id
- date_of_business
- paid_sales_with_tax
- paid_sales_no_tax
- promos_with_tax
- promos_no_tax
- comps_with_tax
- comps_no_tax
- included_service_charge_with_tax
- included_service_charge_no_tax
- last_modified
- deleted_at

### Sales: Product Item

- Path: `/public/v1/sales/product_item/`
- OperationId: listSalesByProductItems

| Param | In | Type | Description |
|---|---|---|---|
| page | query | integer | A page number within the paginated result set. |
| page_size | query | integer | Number of results to return per page. |
| date | query | string <date> | Specific date to get data for in form `YYYY-MM-DD` |
| date_from | query | string <date> | Get data from this date (inclusive); use `YYYY-MM-DD` format |
| date_to | query | string <date> | Get data up to this date (inclusive); use `YYYY-MM-DD` format |
| location_id | query | string | Filter data to specific location. It is an integer ID e.g. `location_id=1` This parameter can be added multiple times to select more than one type. |
| area_id | query | string | Filter data to specific area. It is an integer ID e.g. `area_id=1` This parameter can be added multiple times to select more than one type. |
| last_modified | query | string <datetime> | Get data modified after this datetime (inclusive); use ISO 8601 format. e.g. `1998-02-14T00:00:00.000000Z` |
| product_category_id | query | string | Filter data to specific product category. It is an integer ID e.g. `product_category_id=1` This parameter can be added multiple times to select more than one type. |
| product_category_name | query | string | Filter data to specific product category. It is the name of the category (case-insensitve) e.g. `product_category_name=Food` This parameter can be added multiple times to select more than one type. |
| product_item_id | query | string | Filter data to specific product item. It is an integer ID e.g. `product_item_id=1` This parameter can be added multiple times to select more than one type. |
| product_item_name | query | string | Filter data to specific product item. It is the name of the item (case-insensitve) e.g. `product_item_name=BLT%20Sandwich` This parameter can be added multiple times to select more than one type. |
| transaction_type | query | string | Filter data to specific transaction type. Type of transaction 1: Ticket Item 2: Ticket Discount 3: Ticket Adjustment `transaction_type=1` This parameter can be added multiple times to select more than one type. |
| include_deleted | query | bool | Include data that has been deleted. It is a boolean, e.g. `true`. |

Response fields (top-level or per-row):

- location_id
- menuitem
- menuitem_id
- transaction_type
- id
- date_of_business
- paid_sales_with_tax
- paid_sales_no_tax
- promos_with_tax
- promos_no_tax
- comps_with_tax
- comps_no_tax
- quantity
- last_modified
- deleted_at

### Sales: Order Type

- Path: `/public/v1/sales/order_type/`
- OperationId: listSalesByOrderTypes

| Param | In | Type | Description |
|---|---|---|---|
| page | query | integer | A page number within the paginated result set. |
| page_size | query | integer | Number of results to return per page. |
| date | query | string <date> | Specific date to get data for in form `YYYY-MM-DD` |
| date_from | query | string <date> | Get data from this date (inclusive); use `YYYY-MM-DD` format |
| date_to | query | string <date> | Get data up to this date (inclusive); use `YYYY-MM-DD` format |
| location_id | query | string | Filter data to specific location. It is an integer ID e.g. `location_id=1` This parameter can be added multiple times to select more than one type. |
| area_id | query | string | Filter data to specific area. It is an integer ID e.g. `area_id=1` This parameter can be added multiple times to select more than one type. |
| last_modified | query | string <datetime> | Get data modified after this datetime (inclusive); use ISO 8601 format. e.g. `1998-02-14T00:00:00.000000Z` |
| order_type | query | string | Filter data to specific order type. It is an integer ID e.g. `order_type=1` This parameter can be added multiple times to select more than one type. |
| order_type_name | query | string | Filter data to specific order type. It is an integer ID e.g. `order_type_name=1` This parameter can be added multiple times to select more than one type. |
| include_deleted | query | bool | Include data that has been deleted. It is a boolean, e.g. `true`. |

Response fields (top-level or per-row):

- location_id
- order_type
- order_type_id
- id
- date_of_business
- paid_sales_with_tax
- paid_sales_no_tax
- promos_with_tax
- promos_no_tax
- comps_with_tax
- comps_no_tax
- included_service_charge_with_tax
- included_service_charge_no_tax
- last_modified
- number_transactions
- guest_count
- deleted_at

### Sales: Revenue Center

- Path: `/public/v1/sales/revenue_center/`
- OperationId: listSalesByRevenueCenters

| Param | In | Type | Description |
|---|---|---|---|
| page | query | integer | A page number within the paginated result set. |
| page_size | query | integer | Number of results to return per page. |
| date | query | string <date> | Specific date to get data for in form `YYYY-MM-DD` |
| date_from | query | string <date> | Get data from this date (inclusive); use `YYYY-MM-DD` format |
| date_to | query | string <date> | Get data up to this date (inclusive); use `YYYY-MM-DD` format |
| location_id | query | string | Filter data to specific location. It is an integer ID e.g. `location_id=1` This parameter can be added multiple times to select more than one type. |
| area_id | query | string | Filter data to specific area. It is an integer ID e.g. `area_id=1` This parameter can be added multiple times to select more than one type. |
| last_modified | query | string <datetime> | Get data modified after this datetime (inclusive); use ISO 8601 format. e.g. `1998-02-14T00:00:00.000000Z` |
| revenue_center | query | string | Filter data to specific revenue center. It is an integer ID e.g. `revenue_center=1` This parameter can be added multiple times to select more than one type. |
| revenue_center_name | query | string | Filter data to specific revenue center. It is an integer ID e.g. `revenue_center_name=1` This parameter can be added multiple times to select more than one type. |
| include_deleted | query | bool | Include data that has been deleted. It is a boolean, e.g. `true`. |

Response fields (top-level or per-row):

- location_id
- revenue_center
- revenue_center_id
- id
- date_of_business
- paid_sales_with_tax
- paid_sales_no_tax
- promos_with_tax
- promos_no_tax
- comps_with_tax
- comps_no_tax
- included_service_charge_with_tax
- included_service_charge_no_tax
- last_modified
- number_transactions
- guest_count
- deleted_at

### Categorical: Product Item

- Path: `/public/v1/sales/categorical/product_item/`
- OperationId: listProductItems

| Param | In | Type | Description |
|---|---|---|---|
| page | query | integer | A page number within the paginated result set. |
| page_size | query | integer | Number of results to return per page. |
| location_id | query | string | Filter data to specific location. It is an integer ID e.g. `location_id=1` This parameter can be added multiple times to select more than one type. |
| area_id | query | string | Filter data to specific area. It is an integer ID e.g. `area_id=1` This parameter can be added multiple times to select more than one type. |
| last_modified | query | string <datetime> | Get data modified after this datetime (inclusive); use ISO 8601 format. e.g. `1998-02-14T00:00:00.000000Z` |
| product_category_id | query | string | Filter data to specific product category. It is an integer ID e.g. `product_category_id=1` This parameter can be added multiple times to select more than one type. |
| product_category_name | query | string | Filter data to specific product category. It is the name of the category (case-insensitve) e.g. `product_category_name=Food` This parameter can be added multiple times to select more than one type. |
| show_visible_only | query | bool | Show only menu items that are visible on the current menu. It is a boolean, e.g. `true`. |
| include_deleted | query | bool | Include data that has been deleted. It is a boolean, e.g. `true`. |

Response fields (top-level or per-row):

- id
- name
- local_id
- pos_code
- size
- price
- category
- category_name
- division
- division_name
- parent_division
- parent_division_name
- is_visible
- deleted_at

### Categorical: Order Type

- Path: `/public/v1/sales/categorical/order_type/`
- OperationId: listOrderTypes

| Param | In | Type | Description |
|---|---|---|---|
| page | query | integer | A page number within the paginated result set. |
| page_size | query | integer | Number of results to return per page. |
| location_id | query | string | Filter data to specific location. It is an integer ID e.g. `location_id=1` This parameter can be added multiple times to select more than one type. |
| area_id | query | string | Filter data to specific area. It is an integer ID e.g. `area_id=1` This parameter can be added multiple times to select more than one type. |
| last_modified | query | string <datetime> | Get data modified after this datetime (inclusive); use ISO 8601 format. e.g. `1998-02-14T00:00:00.000000Z` |
| include_deleted | query | bool | Include data that has been deleted. It is a boolean, e.g. `true`. |

Response fields (top-level or per-row):

- id
- name
- local_id
- deleted_at
