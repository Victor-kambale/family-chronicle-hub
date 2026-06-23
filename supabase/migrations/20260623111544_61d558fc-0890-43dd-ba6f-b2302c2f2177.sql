-- Allow any authenticated user to read files in creator-videos bucket
DROP POLICY IF EXISTS "creator videos readable by authenticated" ON storage.objects;
CREATE POLICY "creator videos readable by authenticated"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'creator-videos');

DROP POLICY IF EXISTS "video thumbnails readable by authenticated" ON storage.objects;
CREATE POLICY "video thumbnails readable by authenticated"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'video-thumbnails');