import json

# Read JSON data
with open('data/pip_bruno.json', 'r', encoding='utf-8') as f:
    data = json.load(f)

print(f"Total students: {len(data['students'])}")

# Create SQL insert statements
sql_lines = []
sql_lines.append("-- Insert students data")

for student in data['students']:
    # Escape single quotes
    nama = student.get('nama', '').replace("'", "''")
    sekolah = student.get('sekolah', '').replace("'", "''")
    namaIbu = student.get('namaIbu', '').replace("'", "''") if student.get('namaIbu') else ''
    
    sql = f"""INSERT INTO students (id, npsn, sekolah, nama, nisn, kelas, nama_ibu) VALUES ('{student['id']}', '{student['npsn']}', '{sekolah}', '{nama}', '{student['nisn']}', '{student['kelas']}', '{namaIbu}');"""
    sql_lines.append(sql)

# Write to SQL file
with open('import_students.sql', 'w', encoding='utf-8') as f:
    f.write('\n'.join(sql_lines))

print(f"Generated {len(sql_lines)-1} INSERT statements")
print("File saved: import_students.sql")
print("\nCopy the content of import_students.sql to Supabase SQL Editor and run it.")
