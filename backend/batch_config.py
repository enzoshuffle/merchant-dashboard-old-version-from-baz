# Configuration for batched DynamoDB fetching

# Batch size - number of pages to fetch in each batch
BATCH_SIZE = 100000

# Maximum pages to fetch (None = fetch all data)
# Set to a number for testing or limiting the fetch
MAX_PAGES = None

# Page size for individual DynamoDB requests
PAGE_SIZE = 200

# Delay between batches (seconds) - be respectful to the API
BATCH_DELAY = 1

# Progress reporting frequency (report every N pages)
PROGRESS_REPORT_INTERVAL = 10000
