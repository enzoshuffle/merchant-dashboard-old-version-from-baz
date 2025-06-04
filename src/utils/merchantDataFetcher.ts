
import { ApiDataItem } from '@/types/merchant';

export const fetchMerchantData = async (): Promise<ApiDataItem[]> => {
  const response = await fetch(
    'https://script.googleusercontent.com/a/macros/shuffle.finance/echo?user_content_key=AehSKLhCvm5dH7EuoZxLs9WUtYljqlAMCi1DJxoECnnR66MjEmjhlmW9IA7HcOsxHvQZpK1ZYjMUvNcKlMzkJ8NwuuKJEXbqF8FaCE2Mo-dinnHxsyzV1FVvrYWOWtzS5tKGEQXyfED-uyCwW-hGICyk85R9wyyWNVFrn9J0GZfHLMav7xpNw6a2OtQvkH_E6_3NMf6wdXdVkX_I7jofF6Q5FezeruuzdckiFmbewMoFDk2-WFYCLo-2mVNlNeBK6qNvboLLfpPE-FCGCvL3es2CTWii0m-k2uR-JeoQf4rHMipbE_CqYc-WYOZaV3_ktA&lib=MR7Kc_td7vgARHklAwC7OQjcvJKTt5_5m'
  );

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }

  const data = await response.json();
  console.log('Complete fetched data structure:', data);
  console.log('Data type:', typeof data);
  console.log('Is data array?', Array.isArray(data));
  console.log('Data length:', data.length);

  return data;
};
