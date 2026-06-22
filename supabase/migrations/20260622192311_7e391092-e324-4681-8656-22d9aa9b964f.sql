
CREATE POLICY "videos public read" ON storage.objects FOR SELECT
  USING (bucket_id IN ('creator-videos','video-thumbnails'));

CREATE POLICY "videos auth upload own" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id IN ('creator-videos','video-thumbnails')
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "videos owner update" ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id IN ('creator-videos','video-thumbnails')
    AND (auth.uid()::text = (storage.foldername(name))[1] OR public.has_role(auth.uid(),'admin'))
  );

CREATE POLICY "videos owner delete" ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id IN ('creator-videos','video-thumbnails')
    AND (auth.uid()::text = (storage.foldername(name))[1] OR public.has_role(auth.uid(),'admin'))
  );
