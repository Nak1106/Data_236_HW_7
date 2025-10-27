import duckdb from 'duckdb';

// Helper to convert BigInt to Number for JSON serialization
function convertBigInts(obj) {
  if (obj === null || obj === undefined) return obj;
  
  if (typeof obj === 'bigint') {
    return Number(obj);
  }
  
  if (Array.isArray(obj)) {
    return obj.map(convertBigInts);
  }
  
  if (typeof obj === 'object') {
    const converted = {};
    for (const key in obj) {
      converted[key] = convertBigInts(obj[key]);
    }
    return converted;
  }
  
  return obj;
}

export default async function csvSql({ csvPath, sql }) {
  const start = Date.now();
  const db = new duckdb.Database(':memory:');
  const conn = db.connect();
  
  return new Promise((resolve) => {
    
    const runQuery = (query) => {
      return new Promise((res, rej) => {
        conn.run(query, (err) => {
          if (err) rej(err);
          else res();
        });
      });
    };

    
    const allQuery = (query) => {
      return new Promise((res, rej) => {
        conn.all(query, (err, rows) => {
          if (err) rej(err);
          else res(rows);
        });
      });
    };

    
    (async () => {
      try {
        // Step 1: Load CSV into table
        console.log('[csvSql] Loading CSV from:', csvPath);
        await runQuery(`CREATE TABLE trips AS SELECT * FROM read_csv_auto('${csvPath}')`);
        
        // Step 2: Execute the query
        console.log('[csvSql] Running query:', sql.substring(0, 100));
        const rows = await allQuery(sql);
        console.log('[csvSql] Query returned:', rows?.length || 0, 'rows');
        
        // Step 3: Convert BigInts and return results
        const convertedRows = convertBigInts(rows || []);
        
        const out = {
          success: true,
          data: { 
            rows: convertedRows, 
            row_count: convertedRows.length, 
            source: 'uploaded.csv' 
          },
          ts: new Date().toISOString(),
          latency_ms: Date.now() - start
        };
        
        conn.close();
        db.close();
        resolve(out);
      } catch (error) {
        console.error('[csvSql] Error:', error);
        conn.close();
        db.close();
        resolve({ 
          success: false, 
          error: String(error), 
          ts: new Date().toISOString() 
        });
      }
    })();
  });
}